/**
 * write_document.cjs — 从 JSON 批量写入文档内容（高级脚本）
 *
 * 解决原子脚本组合时的常见痛点：
 *   - 批量块创建必须逐个写入（API 不支持大批量一次性提交）
 *   - callout 是容器块，需要先创建再写入子文本
 *   - 表格需要先创建空表再逐格填充
 *   - 表格列宽只能在创建时指定，创建后无法修改
 *
 * ENV:
 *   DOC_ID     — 必需，目标文档 ID
 *   INPUT_JSON — 必需，内容 JSON 文件路径
 *   IFLYTEK_AUTH_MODE — 可选，`tenant`（默认）/ `user` / `auto`
 *
 * 插入位置（三种入口，默认追加到文档末尾）：
 *   AFTER_BLOCK_ID  — 高阶：插入到指定块之后（脚本自动查 parent_id 和 index+1）
 *   PARENT_BLOCK_ID + INSERT_INDEX — 低阶：精确指定父块和子块索引
 *     PARENT_BLOCK_ID 默认 = DOC_ID（文档根）
 *     INSERT_INDEX    默认 = -1（父块末尾）；0=开头；N=第 N 位
 *
 * INPUT_JSON 格式：
 * {
 *   "blocks": [
 *     { "type": "heading2", "text": "标题" },
 *     { "type": "text", "text": "段落内容" },
 *     { "type": "bullet", "text": "列表项" },
 *     { "type": "ordered", "text": "有序列表项" },
 *     { "type": "code", "text": "代码内容" },
 *     { "type": "quote", "text": "引用" },
 *     { "type": "divider" },
 *     { "type": "callout", "text": "高亮内容", "emoji": "rocket", "bg": 2, "border": 2 },
 *     { "type": "table", "data": [["列1","列2"],["值1","值2"]] },  // 纯文本
 *     { "type": "table", "data": [["版本","内容"],["v1.0",["条目1","条目2"]]] },  // 有序列表
 *     { "type": "table", "data": [["版本","内容"],["v1.0",[{"type":"bullet","text":"无序"},{"type":"ordered","text":"有序"}]]] },
 *     { "type": "image", "path": "/absolute/path/to/photo.png" },
 *     { "type": "file", "path": "/absolute/path/to/document.pdf" },
 *     { "type": "sheet", "row_size": 10, "column_size": 5 },     // 嵌入电子表格引用（row_size/column_size 必填）
 *     { "type": "bitable", "view_type": 1 }                       // 嵌入多维表格引用（view_type 必填，1=Grid 2=Kanban）
 *       可选: column_width=[200,500] (不传则按内容加权自动计算，总宽约700)
 *             header_row=true (默认开启，首行显示为表头，样式由平台控制)
 *             align=2 (单元格对齐, 1=左 2=居中 3=右, 默认居中)
 *   ]
 * }
 *
 * 输出新增字段（仅在文档内创建了嵌入 sheet/bitable 块时出现）：
 *   embedded_resources: [
 *     { type:'sheet',   block_id, spreadsheet_token, sheet_id, raw_token },
 *     { type:'bitable', block_id, app_token,         table_id, raw_token }
 *   ]
 *   底层文件 token 已拆解，可直接喂给 scripts/sheet/* 或 scripts/bitable/*；
 *   同文档多次嵌入会共享同一 spreadsheet_token / app_token（不同 sheet_id / table_id）。
 */
const { createClient, getRevision, runWithAuthMode, sleep, paginateAll, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const fs = require('fs');
const pathMod = require('path');
const client = createClient();
/** 由 runWithAuthMode 注入；闭包内为当前有效用户身份 */
let userOpt;
/** 顶层块插入位置（由 main 根据 AFTER_BLOCK_ID / PARENT_BLOCK_ID / INSERT_INDEX 求值，循环中递增） */
let topParentId;
let topNextIndex;

const DOC_ID = process.env.DOC_ID;
if (!DOC_ID) { console.error('ERROR: DOC_ID required'); process.exit(1); }

const input = readJsonInput();
if (!input?.blocks) { console.error('ERROR: INPUT_JSON must contain "blocks" array'); process.exit(1); }

// Heading type map: heading1=3, heading2=4, ..., heading9=11
const HEADING_MAP = {};
for (let i = 1; i <= 9; i++) HEADING_MAP['heading' + i] = i + 2;

function tr(content, style = {}) {
  return { text_run: { content, text_element_style: style } };
}

function mentionUser(userId) {
  return { mention_user: { user_id: userId } };
}

/**
 * 解析文本中的 mention 标记，格式: {{mention:ou_xxx}}
 * 返回 elements 数组（混合 text_run 和 mention_user）
 */
function parseElements(text, style = {}) {
  const regex = /\{\{mention:([\w]+)\}\}/g;
  const elements = [];
  let lastIdx = 0;
  let match;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      elements.push(tr(text.slice(lastIdx, match.index), style));
    }
    elements.push(mentionUser(match[1]));
    lastIdx = match.index + match[0].length;
  }
  if (lastIdx < text.length) {
    elements.push(tr(text.slice(lastIdx), style));
  }
  return elements.length ? elements : [tr(text, style)];
}

/**
 * 把用户友好的 elements 数组转为 API elements（行内混合样式入口）
 * 输入示例: [{content:"普通"}, {content:"加粗", bold:true}, {content:"红字斜体", italic:true, text_color:5}]
 * 每个元素的 content 之外的字段全部透传给 text_run.text_element_style，
 * 因此 bold/italic/underline/strikethrough/inline_code/background_color/text_color/link 均原生可用。
 * 注意：本协议不支持 {{mention:ou_xxx}} 占位（走 elements 时用户应直接传 mention_user_id 等高级 element）。
 */
function userElementsToApi(items) {
  if (!Array.isArray(items)) return null;
  return items.map((el) => {
    const { content = '', mention_user_id, ...rest } = el || {};
    if (mention_user_id) return mentionUser(mention_user_id);
    return { text_run: { content, text_element_style: rest } };
  });
}

// 选 elements：item.elements 优先（混合样式），否则走 parseElements(item.text) 保留 mention 解析
function pickElements(item, fallbackStyle = {}) {
  return item.elements ? userElementsToApi(item.elements) : parseElements(item.text, fallbackStyle);
}

function makeBlock(item) {
  const type = item.type;

  if (HEADING_MAP[type]) {
    const bt = HEADING_MAP[type];
    const key = type;
    return { block_type: bt, [key]: { elements: pickElements(item), style: { align: 1 } } };
  }
  if (type === 'text') return { block_type: 2, text: { elements: pickElements(item, item.bold ? { bold: true } : {}), style: { align: 1 } } };
  if (type === 'bullet') return { block_type: 12, bullet: { elements: pickElements(item), style: { align: 1 } } };
  if (type === 'ordered') return { block_type: 13, ordered: { elements: pickElements(item), style: { align: 1 } } };
  if (type === 'code') return { block_type: 14, code: { elements: pickElements(item), style: { language: item.language || 1 } } };
  if (type === 'quote') return { block_type: 15, quote: { elements: pickElements(item), style: {} } };
  if (type === 'divider') return { block_type: 22, divider: {} };
  // 嵌入引用块（实测约束见 references/docx-block-types.md）：
  //   sheet (30)   必填 row_size + column_size，缺一即 1770001
  //   bitable (18) 必填 view_type（1=Grid 数据表 / 2=Kanban 看板）
  if (type === 'sheet') {
    if (!Number.isInteger(item.row_size) || !Number.isInteger(item.column_size)) {
      throw new Error('sheet block requires integer "row_size" and "column_size"');
    }
    return { block_type: 30, sheet: { row_size: item.row_size, column_size: item.column_size } };
  }
  if (type === 'bitable') {
    const vt = item.view_type ?? 1;
    if (vt !== 1 && vt !== 2) {
      throw new Error('bitable block "view_type" must be 1 (Grid) or 2 (Kanban)');
    }
    return { block_type: 18, bitable: { view_type: vt } };
  }
  // callout, table, image, file 需要特殊处理，这里返回 null
  return null;
}

// 拆解嵌入引用块的复合 token；返回 null 表示拆解失败
function splitEmbeddedToken(rawToken) {
  if (typeof rawToken !== 'string' || !rawToken.includes('_')) return null;
  const idx = rawToken.lastIndexOf('_');
  const head = rawToken.slice(0, idx);
  const tail = rawToken.slice(idx + 1);
  if (!head || !tail) return null;
  return { container: head, inner: tail };
}

// 从 addChild 返回的块中提取嵌入资源信息（如非 sheet/bitable 块返回 null）
function describeEmbeddedResource(created) {
  if (!created) return null;
  if (created.block_type === 30 && created.sheet?.token) {
    const parts = splitEmbeddedToken(created.sheet.token);
    return {
      type: 'sheet',
      block_id: created.block_id,
      raw_token: created.sheet.token,
      spreadsheet_token: parts?.container || null,
      sheet_id: parts?.inner || null,
    };
  }
  if (created.block_type === 18 && created.bitable?.token) {
    const parts = splitEmbeddedToken(created.bitable.token);
    return {
      type: 'bitable',
      block_id: created.block_id,
      raw_token: created.bitable.token,
      app_token: parts?.container || null,
      table_id: parts?.inner || null,
    };
  }
  return null;
}

// 与 scripts/bitable/create_app.cjs / insert_embedded_bitable.cjs 同款清理：
// 嵌入 bitable 新建 table 时自带数条 fields:{} 空记录，统一在创建后清理。
async function cleanBitableEmptyRecords(appToken, tableId) {
  try {
    const recRes = await client.bitable.v1.appTableRecord.search({
      path: { app_token: appToken, table_id: tableId },
      data: { page_size: 100 },
    }, userOpt);
    const emptyIds = (recRes?.data?.items || [])
      .filter((r) => !r.fields || Object.keys(r.fields).length === 0)
      .map((r) => r.record_id);
    if (emptyIds.length === 0) return 0;
    await sleep(200);
    await client.bitable.v1.appTableRecord.batchDelete({
      path: { app_token: appToken, table_id: tableId },
      data: { records: emptyIds },
    }, userOpt);
    return emptyIds.length;
  } catch (e) {
    return { error: e?.response?.data?.msg || e.message };
  }
}

async function addChild(parentId, child, index = -1) {
  const rev = await getRevision(client, DOC_ID, userOpt);
  const res = await client.docx.documentBlockChildren.create({
    path: { document_id: DOC_ID, block_id: parentId },
    params: { document_revision_id: rev },
    data: { children: [child], index },
  }, userOpt);
  return res?.data?.children?.[0] || null;
}

async function writeCallout(item) {
  const calloutBlock = {
    block_type: 19,
    callout: {
      background_color: item.bg || 2,
      border_color: item.border || 2,
      emoji_id: item.emoji || 'book',
    },
  };
  const created = await addChild(topParentId, calloutBlock, topNextIndex);
  if (created?.block_id && item.text) {
    // callout 创建时自带一个空子块，直接更新它而非新建（否则多一行空行）
    const emptyChildId = created.children?.[0];
    if (emptyChildId) {
      await sleep(200);
      const rev = await getRevision(client, DOC_ID, userOpt);
      await client.docx.documentBlock.batchUpdate({
        path: { document_id: DOC_ID },
        params: { document_revision_id: rev },
        data: { requests: [{ block_id: emptyChildId, update_text_elements: { elements: parseElements(item.text), style: { align: 1 } } }] }
      }, userOpt);
    } else {
      // fallback: 没有自带子块时创建
      await sleep(200);
      await addChild(created.block_id, { block_type: 2, text: { elements: parseElements(item.text), style: { align: 1 } } });
    }
  }
  return created;
}

/**
 * 按内容长度加权计算列宽，总宽约 700
 */
function calcColumnWidths(data, cols) {
  const maxLens = Array(cols).fill(0);
  for (const row of data) {
    for (let c = 0; c < cols; c++) {
      const len = String(row[c] ?? '').length;
      if (len > maxLens[c]) maxLens[c] = len;
    }
  }
  const total = maxLens.reduce((a, b) => a + b, 0) || cols;
  return maxLens.map(len => Math.max(60, Math.round((len / total) * 700)));
}

async function writeTable(item) {
  const data = item.data;
  const rows = data.length;
  const cols = data[0]?.length || 0;
  const cellErrors = [];

  // 列数超 9 列截断（insert_table_column 未验证可用）
  const actualCols = Math.min(cols, 9);
  // 行数：创建时最多 9 行，超出用 insert_table_row 逐行追加
  const initRows = Math.min(rows, 9);

  const property = {
    row_size: initRows,
    column_size: actualCols,
    header_row: item.header_row !== false, // 默认开启表头行
  };
  // 列宽：用户指定 > 按内容加权计算
  property.column_width = item.column_width
    ? item.column_width.slice(0, actualCols)
    : calcColumnWidths(data, actualCols);

  const tableBlock = { block_type: 31, table: { property } };
  const created = await addChild(topParentId, tableBlock, topNextIndex);
  if (!created?.block_id) return created;

  // 超过 9 行时逐行追加
  for (let i = initRows; i < rows; i++) {
    const rev = await getRevision(client, DOC_ID, userOpt);
    await client.docx.documentBlock.batchUpdate({
      path: { document_id: DOC_ID },
      params: { document_revision_id: rev },
      data: { requests: [{ block_id: created.block_id, insert_table_row: { row_index: i, insert_count: 1 } }] }
    }, userOpt);
    await sleep(200);
  }

  // 获取全部单元格 ID（含追加的行）
  await sleep(300);
  const tableInfo = await client.docx.documentBlock.get({
    path: { document_id: DOC_ID, block_id: created.block_id }
  }, userOpt);
  const cellIds = tableInfo?.data?.block?.table?.cells || [];

  // 获取每个单元格的自带空子块 ID（用于更新而非新建，避免空行）
  const cellChildMap = {};
  for (const cellId of cellIds) {
    const cellInfo = await client.docx.documentBlock.get({
      path: { document_id: DOC_ID, block_id: cellId }
    }, userOpt);
    const children = cellInfo?.data?.block?.children || [];
    if (children.length > 0) cellChildMap[cellId] = children[0];
    await sleep(100);
  }

  // 逐格填充：更新自带子块（无空行）
  const isHeader = (r) => r === 0;
  const headerStyle = { bold: true };
  const cellAlign = item.align || 2; // 默认居中

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < actualCols; c++) {
      const idx = r * actualCols + c;
      const rawVal = data[r]?.[c];
      const cellId = cellIds[idx];
      if (!cellId) continue;

      const style = isHeader(r) ? headerStyle : {};
      const childId = cellChildMap[cellId];

      try {
        // 数组值 → 多块内容（ordered/bullet/mixed）
        if (Array.isArray(rawVal) && rawVal.length > 0) {
          const blocks = (typeof rawVal[0] === 'string')
            ? rawVal.map(s => ({ block_type: 13, ordered: { elements: [tr(String(s))], style: { align: 1 } } }))
            : rawVal.map(b => makeBlock(b)).filter(Boolean);
          if (blocks.length > 0) {
            // 删除默认子块
            if (childId) {
              const delRev = await getRevision(client, DOC_ID, userOpt);
              await client.docx.documentBlockChildren.batchDelete({
                path: { document_id: DOC_ID, block_id: cellId },
                params: { document_revision_id: delRev },
                data: { start_index: 0, end_index: 1 }
              }, userOpt);
              await sleep(200);
            }
            for (const block of blocks) {
              await addChild(cellId, block);
              await sleep(120);
            }
            // 清理自动补回的空块
            await sleep(200);
            const refreshed = await client.docx.documentBlock.get({ path: { document_id: DOC_ID, block_id: cellId } }, userOpt);
            const cc = refreshed?.data?.block?.children || [];
            if (cc.length > blocks.length) {
              const dr = await getRevision(client, DOC_ID, userOpt);
              await client.docx.documentBlockChildren.batchDelete({
                path: { document_id: DOC_ID, block_id: cellId },
                params: { document_revision_id: dr },
                data: { start_index: 0, end_index: cc.length - blocks.length }
              }, userOpt);
            }
          }
        } else {
          // 普通字符串值
          const val = String(rawVal ?? '');
          if (childId && val) {
            const rev = await getRevision(client, DOC_ID, userOpt);
            await client.docx.documentBlock.batchUpdate({
              path: { document_id: DOC_ID },
              params: { document_revision_id: rev },
              data: { requests: [{ block_id: childId, update_text_elements: { elements: [tr(val, style)], style: { align: cellAlign } } }] }
            }, userOpt);
          } else if (val) {
            await addChild(cellId, {
              block_type: 2,
              text: { elements: [tr(val, style)], style: { align: cellAlign } },
            });
          }
        }
      } catch (e) {
        cellErrors.push({ row: r, col: c, error: e?.response?.data?.msg || e.message });
      }
      await sleep(120);
    }
  }
  if (cellErrors.length > 0) {
    console.error(JSON.stringify({ table_cell_errors: cellErrors, hint: '部分单元格写入失败，检查内容格式或文档权限' }));
  }
  return created;
}

async function writeImage(item) {
  if (!item.path) throw new Error('image block requires "path" field');
  if (!fs.existsSync(item.path)) throw new Error('image file not found: ' + item.path);
  const fileName = item.file_name || pathMod.basename(item.path);

  // Step 1: 创建空 Image Block
  const created = await addChild(topParentId, { block_type: 27, image: {} }, topNextIndex);
  if (!created?.block_id) throw new Error('Failed to create empty image block');

  await sleep(200);

  // Step 2: 上传图片素材到该 Block
  const stat = fs.statSync(item.path);
  const uploadRes = await client.drive.v1.media.uploadAll({
    data: {
      file_name: fileName,
      parent_type: 'docx_image',
      parent_node: created.block_id,
      size: stat.size,
      file: fs.createReadStream(item.path),
    },
  }, userOpt);
  const fileToken = uploadRes?.data?.file_token || uploadRes?.file_token;
  if (!fileToken) throw new Error('Image upload returned no file_token');

  await sleep(200);

  // Step 3: patch replace_image
  const rev = await getRevision(client, DOC_ID, userOpt);
  await client.docx.v1.documentBlock.patch({
    path: { document_id: DOC_ID, block_id: created.block_id },
    params: { document_revision_id: rev },
    data: { replace_image: { token: fileToken } },
  }, userOpt);
  return created;
}

async function writeFile(item) {
  if (!item.path) throw new Error('file block requires "path" field');
  if (!fs.existsSync(item.path)) throw new Error('file not found: ' + item.path);
  const fileName = item.file_name || pathMod.basename(item.path);

  // Step 1: 创建空 File Block（返回 View Block 包裹 File Block）
  const created = await addChild(topParentId, { block_type: 23, file: { token: '' } }, topNextIndex);
  // File Block 在 View Block 的 children 中
  const fileBlockId = created?.children?.[0] || created?.block_id;
  if (!fileBlockId) throw new Error('Failed to create empty file block');

  await sleep(200);

  // Step 2: 上传文件素材
  const stat = fs.statSync(item.path);
  const uploadRes = await client.drive.v1.media.uploadAll({
    data: {
      file_name: fileName,
      parent_type: 'docx_file',
      parent_node: fileBlockId,
      size: stat.size,
      file: fs.createReadStream(item.path),
    },
  }, userOpt);
  const fileToken = uploadRes?.data?.file_token || uploadRes?.file_token;
  if (!fileToken) throw new Error('File upload returned no file_token');

  await sleep(200);

  // Step 3: patch replace_file
  const rev = await getRevision(client, DOC_ID, userOpt);
  await client.docx.v1.documentBlock.patch({
    path: { document_id: DOC_ID, block_id: fileBlockId },
    params: { document_revision_id: rev },
    data: { replace_file: { token: fileToken } },
  }, userOpt);
  return created;
}

/**
 * 根据 AFTER_BLOCK_ID 推算 parent_id 和目标 index（= AFTER 块在父 children 中的位置 + 1）
 * 实现：SDK 无"按 parent 列 children"接口，走文档级 documentBlock.list 一次性取全文档，
 * 再从 target 的 parent_id 找到父块，读其 children 数组求 index。
 */
async function resolveAfterBlock(afterBlockId) {
  const all = await paginateAll((pageToken, pageSize) =>
    client.docx.documentBlock.list({
      path: { document_id: DOC_ID },
      params: { page_size: pageSize, page_token: pageToken },
    }, userOpt)
  );
  const target = all.find(b => b.block_id === afterBlockId);
  if (!target) throw new Error(`AFTER_BLOCK_ID ${afterBlockId} 未在文档中找到`);
  const parentId = target.parent_id;
  if (!parentId) throw new Error(`AFTER_BLOCK_ID ${afterBlockId} 无父块（不能在文档根之后插入）`);
  const parent = all.find(b => b.block_id === parentId);
  const children = parent?.children || [];
  const idx = children.indexOf(afterBlockId);
  if (idx === -1) throw new Error(`AFTER_BLOCK_ID ${afterBlockId} 不在父块 ${parentId} 的 children 中`);
  return { parentId, index: idx + 1 };
}

async function main() {
  await runWithAuthMode(async (opt) => {
    userOpt = opt;

    // 解析插入位置：AFTER_BLOCK_ID 优先；否则 PARENT_BLOCK_ID + INSERT_INDEX
    const { AFTER_BLOCK_ID, PARENT_BLOCK_ID, INSERT_INDEX } = process.env;
    if (AFTER_BLOCK_ID) {
      const { parentId, index } = await resolveAfterBlock(AFTER_BLOCK_ID);
      topParentId = parentId;
      topNextIndex = index;
    } else {
      topParentId = PARENT_BLOCK_ID || DOC_ID;
      topNextIndex = INSERT_INDEX !== undefined ? Number(INSERT_INDEX) : -1;
    }

    let ok = 0, fail = 0;
    const embeddedResources = [];

    for (const item of input.blocks) {
      try {
        if (item.type === 'callout') {
          await writeCallout(item);
        } else if (item.type === 'table') {
          await writeTable(item);
        } else if (item.type === 'image') {
          await writeImage(item);
        } else if (item.type === 'file') {
          await writeFile(item);
        } else {
          const block = makeBlock(item);
          if (block) {
            const created = await addChild(topParentId, block, topNextIndex);
            const resource = describeEmbeddedResource(created);
            if (resource) {
              if (resource.type === 'bitable' && resource.app_token && resource.table_id) {
                await sleep(200);
                const cleanResult = await cleanBitableEmptyRecords(resource.app_token, resource.table_id);
                if (typeof cleanResult === 'number') resource.cleaned_empty_records = cleanResult;
                else resource.clean_empty_records_error = cleanResult.error;
              }
              embeddedResources.push(resource);
            }
          } else {
            console.error('Unknown type: ' + item.type);
            fail++;
            continue;
          }
        }
        ok++;
        // 指定位置插入时，每写一块就向后推一位，保持顺序；-1（末尾）不需要递增
        if (topNextIndex !== -1) topNextIndex++;
      } catch (e) {
        const code = e?.response?.data?.code;
        const msg = e?.response?.data?.msg || e.message;
        const errInfo = { block_type: item.type, error: msg, code };
        if (code === 99991672) errInfo.hint = '缺少 API scope，去开放平台添加权限并发布新版本';
        else if (code === 99991668) errInfo.hint = '无文档权限，用 set_public_permission.cjs 或 add_member_permission.cjs 授权';
        else errInfo.hint = '检查块内容格式是否正确，参考 references/docx-block-types.md';
        console.error(JSON.stringify(errInfo));
        fail++;
      }
      await sleep(200);
    }

    const output = { ok, fail, total: input.blocks.length, parent_id: topParentId, final_index: topNextIndex };
    if (embeddedResources.length > 0) {
      output.embedded_resources = embeddedResources;
      output.embedded_hint = '已嵌入 sheet/bitable 引用块，复合 token 已拆解。后续读写请用拆解后的字段调用 scripts/sheet/* 或 scripts/bitable/*（详见 references/docx.md 嵌入 sheet/bitable 章节）';
    }
    if (fail > 0) {
      output.hint = '部分块写入失败，查看上方 stderr 中的 JSON 错误详情和 hint 进行修复';
    }
    writeOutput(output);
  });
}

main().catch(writeError);
