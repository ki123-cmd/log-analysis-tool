/**
 * append_table_rows.cjs — 向文档中已有的表格追加行
 *
 * ENV:
 *   DOC_ID         — 必需，文档 ID
 *   TABLE_BLOCK_ID — 可选，表格块 ID（不传则自动查找文档中最后一个表格）
 *   IFLYTEK_AUTH_MODE — 可选: tenant 默认 / user / auto
 *
 * STDIN JSON:
 * {
 *   "rows": [["值1","值2","值3"], ["值4","值5","值6"]]
 * }
 *
 * 示例：
 *   DOC_ID='doxrzXXX' node scripts/docx/append_table_rows.cjs <<'EOF'
 *   { "rows": [["v1.2", "2026-04-03", "新功能说明"]] }
 *   EOF
 *
 *   # 单元格内写有序列表（字符串数组 → ordered list）
 *   { "rows": [["v1.3", "2026-04-03", ["条目1", "条目2"]]] }
 *
 *   # 单元格内写任意块类型组合（对象数组，复用 write_document 块格式）
 *   { "rows": [["v1.3", "2026-04-03", [
 *     {"type":"ordered","text":"有序条目1"},
 *     {"type":"ordered","text":"有序条目2"},
 *     {"type":"bullet","text":"无序条目"},
 *     {"type":"text","text":"纯文本段落"}
 *   ]]] }
 *
 *   # 自动找最后一个表格追加；也可指定 TABLE_BLOCK_ID
 *   DOC_ID='doxrzXXX' TABLE_BLOCK_ID='blkXXX' node scripts/docx/append_table_rows.cjs <<'EOF'
 *   { "rows": [["a","b","c"]] }
 *   EOF
 */
const { createClient, getCallOptionsForMode, getRevision, readJsonInput, sleep, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

const DOC_ID = process.env.DOC_ID;
if (!DOC_ID) { console.error('ERROR: DOC_ID required'); process.exit(1); }

const input = readJsonInput();
if (!input?.rows?.length) { console.error('ERROR: stdin JSON must contain non-empty "rows" array'); process.exit(1); }

function tr(content, style = {}) {
  return { text_run: { content, text_element_style: style } };
}

/**
 * 把用户友好的 elements 数组转为 API elements（行内混合样式入口）
 * 输入示例: [{content:"普通"}, {content:"加粗", bold:true}, {content:"斜体红字", italic:true, text_color:5}]
 * 每个元素的 content 之外的字段全部透传给 text_run.text_element_style，
 * 因此 bold/italic/underline/strikethrough/inline_code/background_color/text_color/link 均原生可用。
 */
function userElementsToApi(items) {
  if (!Array.isArray(items)) return null;
  return items.map((el) => {
    const { content = '', ...style } = el || {};
    return { text_run: { content, text_element_style: style } };
  });
}

// 选 elements：优先用 item.elements (混合样式)，否则用 item.text + item.bold (向后兼容)
function pickElements(item, fallbackStyle = {}) {
  return item.elements ? userElementsToApi(item.elements) : [tr(item.text, fallbackStyle)];
}

// Heading type map: heading1=3, heading2=4, ..., heading9=11
const HEADING_MAP = {};
for (let i = 1; i <= 9; i++) HEADING_MAP['heading' + i] = i + 2;

/**
 * 将简化块描述转为 API block 结构（与 write_document.cjs 同格式）
 * 支持: text, bullet, ordered, heading1-9, code, quote, divider
 *
 * 富样式：text/heading/bullet/ordered/quote 类型可传 elements 数组取代 text+bold,
 *   { type:"text", elements:[{content:"a"}, {content:"b", bold:true, italic:true}] }
 */
function makeBlock(item) {
  if (typeof item === 'string') return { block_type: 2, text: { elements: [tr(item)], style: { align: 1 } } };
  const type = item.type;
  if (HEADING_MAP[type]) return { block_type: HEADING_MAP[type], [type]: { elements: pickElements(item), style: { align: 1 } } };
  if (type === 'text') return { block_type: 2, text: { elements: pickElements(item, item.bold ? { bold: true } : {}), style: { align: 1 } } };
  if (type === 'bullet') return { block_type: 12, bullet: { elements: pickElements(item), style: { align: 1 } } };
  if (type === 'ordered') return { block_type: 13, ordered: { elements: pickElements(item), style: { align: 1 } } };
  if (type === 'code') return { block_type: 14, code: { elements: pickElements(item), style: { language: item.language || 1 } } };
  if (type === 'quote') return { block_type: 15, quote: { elements: pickElements(item), style: {} } };
  if (type === 'divider') return { block_type: 22, divider: {} };
  return null;
}

/**
 * 解析单元格值为块数组:
 *   "string"          → [text block]
 *   ["a","b"]         → [ordered, ordered]  (字符串数组 → 有序列表，向后兼容)
 *   [{type,text},...] → [各类型 block]      (对象数组 → 任意块组合)
 */
function parseCellValue(rawVal) {
  if (!Array.isArray(rawVal)) return null; // 普通字符串走原有逻辑
  if (rawVal.length === 0) return [];
  // 判断是字符串数组还是对象数组
  if (typeof rawVal[0] === 'string') {
    // 字符串数组 → 全部转为 ordered（向后兼容）
    return rawVal.map(s => ({ block_type: 13, ordered: { elements: [tr(String(s))], style: { align: 1 } } }));
  }
  // 对象数组 → 逐个 makeBlock
  return rawVal.map(makeBlock).filter(Boolean);
}

async function findLastTable() {
  const doc = await client.docx.documentBlock.get({
    path: { document_id: DOC_ID, block_id: DOC_ID }
  }, userOpt);
  const children = doc?.data?.block?.children || [];
  // 从后往前找第一个表格块
  for (let i = children.length - 1; i >= 0; i--) {
    await sleep(100);
    const b = await client.docx.documentBlock.get({
      path: { document_id: DOC_ID, block_id: children[i] }
    }, userOpt);
    if (b?.data?.block?.block_type === 31) {
      return b.data.block;
    }
  }
  return null;
}

async function main() {
  // 1. 定位表格
  let tableBlock;
  const tableBlockId = process.env.TABLE_BLOCK_ID;
  if (tableBlockId) {
    const b = await client.docx.documentBlock.get({
      path: { document_id: DOC_ID, block_id: tableBlockId }
    }, userOpt);
    tableBlock = b?.data?.block;
    if (!tableBlock || tableBlock.block_type !== 31) {
      console.error(JSON.stringify({ error: `${tableBlockId} 不是表格块`, hint: '检查 TABLE_BLOCK_ID 是否正确，block_type 必须为 31' }));
      process.exit(1);
    }
  } else {
    tableBlock = await findLastTable();
    if (!tableBlock) {
      console.error(JSON.stringify({ error: '文档中未找到表格', hint: '先用 write_document.cjs 创建表格，或指定 TABLE_BLOCK_ID' }));
      process.exit(1);
    }
  }

  const blockId = tableBlock.block_id;
  const colCount = tableBlock.table?.property?.column_size || 0;
  const existingRows = tableBlock.table?.property?.row_size || 0;

  // 2. 逐行追加
  const newRows = input.rows;
  for (let i = 0; i < newRows.length; i++) {
    const rev = await getRevision(client, DOC_ID, userOpt);
    await client.docx.documentBlock.batchUpdate({
      path: { document_id: DOC_ID },
      params: { document_revision_id: rev },
      data: { requests: [{ block_id: blockId, insert_table_row: { row_index: existingRows + i, insert_count: 1 } }] }
    }, userOpt);
    await sleep(200);
  }

  // 3. 获取更新后的表格信息
  await sleep(300);
  const updated = await client.docx.documentBlock.get({
    path: { document_id: DOC_ID, block_id: blockId }
  }, userOpt);
  const cellIds = updated?.data?.block?.table?.cells || [];
  const totalRows = updated?.data?.block?.table?.property?.row_size || 0;

  // 4. 获取新增行的单元格子块 ID
  const startCellIdx = existingRows * colCount;
  const newCellIds = cellIds.slice(startCellIdx);

  const cellChildMap = {};
  for (const cellId of newCellIds) {
    const cellInfo = await client.docx.documentBlock.get({
      path: { document_id: DOC_ID, block_id: cellId }
    }, userOpt);
    const children = cellInfo?.data?.block?.children || [];
    if (children.length > 0) cellChildMap[cellId] = children[0];
    await sleep(100);
  }

  // 5. 填充单元格
  const cellErrors = [];
  const cellAlign = input.align || 2;

  for (let r = 0; r < newRows.length; r++) {
    for (let c = 0; c < colCount; c++) {
      const idx = r * colCount + c;
      const rawVal = newRows[r]?.[c];
      const cellId = newCellIds[idx];
      if (!cellId) continue;

      const childId = cellChildMap[cellId];
      const blocks = parseCellValue(rawVal);

      try {
        if (blocks !== null && blocks.length > 0) {
          // 多块内容（有序/无序列表、混合块等）
          // 先删除默认空文本块
          if (childId) {
            const delRev = await getRevision(client, DOC_ID, userOpt);
            await client.docx.documentBlockChildren.batchDelete({
              path: { document_id: DOC_ID, block_id: cellId },
              params: { document_revision_id: delRev },
              data: { start_index: 0, end_index: 1 }
            }, userOpt);
            await sleep(200);
          }
          // 逐个创建块
          for (const block of blocks) {
            const rev = await getRevision(client, DOC_ID, userOpt);
            await client.docx.documentBlockChildren.create({
              path: { document_id: DOC_ID, block_id: cellId },
              params: { document_revision_id: rev },
              data: { children: [block], index: -1 }
            }, userOpt);
            await sleep(150);
          }
          // 清理平台自动补回的空块
          await sleep(200);
          const refreshed = await client.docx.documentBlock.get({ path: { document_id: DOC_ID, block_id: cellId } }, userOpt);
          const cellChildren = refreshed?.data?.block?.children || [];
          if (cellChildren.length > blocks.length) {
            const delRev2 = await getRevision(client, DOC_ID, userOpt);
            await client.docx.documentBlockChildren.batchDelete({
              path: { document_id: DOC_ID, block_id: cellId },
              params: { document_revision_id: delRev2 },
              data: { start_index: 0, end_index: cellChildren.length - blocks.length }
            }, userOpt);
          }
        } else {
          // 普通字符串值
          const val = String(rawVal ?? '');
          if (!val) continue;
          if (childId) {
            const rev = await getRevision(client, DOC_ID, userOpt);
            await client.docx.documentBlock.batchUpdate({
              path: { document_id: DOC_ID },
              params: { document_revision_id: rev },
              data: { requests: [{ block_id: childId, update_text_elements: { elements: [tr(val)], style: { align: cellAlign } } }] }
            }, userOpt);
          } else {
            const rev = await getRevision(client, DOC_ID, userOpt);
            await client.docx.documentBlockChildren.create({
              path: { document_id: DOC_ID, block_id: cellId },
              params: { document_revision_id: rev },
              data: { children: [{ block_type: 2, text: { elements: [tr(val)], style: { align: cellAlign } } }] }
            }, userOpt);
          }
        }
      } catch (e) {
        cellErrors.push({ row: existingRows + r, col: c, error: e?.response?.data?.msg || e.message });
      }
      await sleep(120);
    }
  }

  const result = {
    table_block_id: blockId,
    rows_before: existingRows,
    rows_added: newRows.length,
    rows_after: totalRows,
  };
  if (cellErrors.length > 0) {
    result.cell_errors = cellErrors;
    result.hint = '部分单元格写入失败，检查内容格式或文档权限';
  }
  writeOutput(result);
}
main().catch(writeError);
