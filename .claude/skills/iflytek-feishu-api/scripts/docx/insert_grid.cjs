/**
 * insert_grid.cjs — 向文档插入分栏布局（Grid Block）
 *
 * 封装飞书 DocX FAQ #8 的流程：
 *   1. 创建 Grid Block（指定列数）
 *   2. 可选：向各列填充内容块
 *
 * ENV:
 *   DOC_ID       — 必需，目标文档 ID
 *   COLUMN_COUNT — 可选，列数（默认 2）
 *   BLOCK_ID     — 可选，父块 ID（默认 DOC_ID）
 *   INDEX        — 可选，插入位置（默认 -1）
 *   IFLYTEK_AUTH_MODE — 可选: tenant 默认 / user / auto
 *
 * STDIN JSON（可选）：
 * {
 *   "columns": [
 *     [{ "type": "text", "text": "左列内容" }],
 *     [{ "type": "text", "text": "右列内容" }]
 *   ]
 * }
 *
 * 支持的列内容块类型: text, heading1-9, bullet, ordered, code, quote, divider
 *
 * SDK: docx.documentBlockChildren.create
 */
const { createClient, getCallOptionsForMode, getRevision, readJsonInput, sleep, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

const DOC_ID = process.env.DOC_ID;
if (!DOC_ID) { console.error('ERROR: DOC_ID required'); process.exit(1); }

const HEADING_MAP = {};
for (let i = 1; i <= 9; i++) HEADING_MAP['heading' + i] = i + 2;

function tr(content, style = {}) {
  return { text_run: { content, text_element_style: style } };
}

function makeBlock(item) {
  const type = item.type;
  if (HEADING_MAP[type]) {
    return { block_type: HEADING_MAP[type], [type]: { elements: [tr(item.text)], style: { align: 1 } } };
  }
  if (type === 'text') return { block_type: 2, text: { elements: [tr(item.text, item.bold ? { bold: true } : {})], style: { align: 1 } } };
  if (type === 'bullet') return { block_type: 12, bullet: { elements: [tr(item.text)], style: { align: 1 } } };
  if (type === 'ordered') return { block_type: 13, ordered: { elements: [tr(item.text)], style: { align: 1 } } };
  if (type === 'code') return { block_type: 14, code: { elements: [tr(item.text)], style: { language: item.language || 1 } } };
  if (type === 'quote') return { block_type: 15, quote: { elements: [tr(item.text)], style: {} } };
  if (type === 'divider') return { block_type: 22, divider: {} };
  return null;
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

async function main() {
  const parentBlockId = process.env.BLOCK_ID || DOC_ID;
  const columnCount = Number(process.env.COLUMN_COUNT || 2);
  const index = process.env.INDEX ? Number(process.env.INDEX) : -1;

  // Step 1: 创建 Grid Block
  const gridBlock = { block_type: 24, grid: { column_size: columnCount } };
  const created = await addChild(parentBlockId, gridBlock, index);
  if (!created?.block_id) {
    console.error('ERROR: Failed to create grid block');
    process.exit(1);
  }

  const columnBlockIds = created.children || [];
  const result = {
    grid_block_id: created.block_id,
    column_block_ids: columnBlockIds,
    columns_filled: 0,
  };

  // Step 2: 可选 — 向各列填充内容
  const input = readJsonInput();
  if (input?.columns && Array.isArray(input.columns)) {
    for (let colIdx = 0; colIdx < input.columns.length && colIdx < columnBlockIds.length; colIdx++) {
      const colBlocks = input.columns[colIdx];
      const colId = columnBlockIds[colIdx];
      if (!colBlocks || !Array.isArray(colBlocks)) continue;

      for (const item of colBlocks) {
        const block = makeBlock(item);
        if (block) {
          await addChild(colId, block);
          await sleep(200);
        } else {
          console.error('Unsupported block type in grid column: ' + item.type);
        }
      }
      result.columns_filled++;
    }

    // 清理各列的默认空 text block（grid_column 创建时自带）
    for (let colIdx = 0; colIdx < columnBlockIds.length; colIdx++) {
      const colBlocks = input.columns[colIdx];
      if (!colBlocks || colBlocks.length === 0) continue;
      try {
        await sleep(300);
        const colInfo = await client.docx.v1.documentBlock.get({
          path: { document_id: DOC_ID, block_id: columnBlockIds[colIdx] }
        }, userOpt);
        const children = colInfo?.data?.block?.children || [];
        // 默认空块是第一个 child，如果有新内容则删除它
        if (children.length > colBlocks.length) {
          const rev = await getRevision(client, DOC_ID, userOpt);
          await client.docx.documentBlockChildren.batchDelete({
            path: { document_id: DOC_ID, block_id: columnBlockIds[colIdx] },
            params: { document_revision_id: rev },
            data: { start_index: 0, end_index: 1 },
          }, userOpt);
        }
      } catch (e) {
        // 清理失败不影响主流程
        console.error('Warning: failed to clean default empty block in column ' + colIdx);
      }
    }
  }

  result.document_id = DOC_ID;
  result.url = `https://yf2ljykclb.xfchat.iflytek.com/docx/${DOC_ID}`;
  result.hints = {
    add_content_to_column: `DOC_ID='${DOC_ID}' BLOCK_ID='${columnBlockIds[0] || 'column_block_id'}' node scripts/docx/create_block.cjs  (向列中追加块)`,
    column_block_types: 'text, heading1~9, bullet, ordered, code, quote, divider',
  };
  writeOutput(result);
}
main().catch(writeError);
