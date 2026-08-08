/**
 * read_embedded_sheet.cjs — 读取文档中嵌入电子表格 (block_type=30) 的数据
 *
 * 自动完成：定位 sheet block → 拆解复合 token → 调 sheets v2 read_range
 *
 * 定位 block 的三种方式（按优先级）：
 *   BLOCK_ID  — 精确指定 sheet block_id（最常用）
 *   NTH       — 文档中第 N 个 sheet block（从 1 开始；N=1 即首个）
 *   默认      — 自动取文档中第 1 个 sheet block
 *
 * ENV:
 *   DOC_ID           必需
 *   BLOCK_ID         可选 sheet block 的 block_id
 *   NTH              可选 文档中第 N 个 sheet 块，默认 1
 *   CELL_RANGE       可选 单元格范围（不含 sheet_id 前缀），如 'A1:E10'。
 *                    不传则按 block 的 row_size/column_size 读整张表
 *   VALUE_RENDER     可选 ToString（默认） / FormattedValue / UnformattedValue
 *   IFLYTEK_AUTH_MODE 可选 tenant / user / auto
 *
 * 输出：
 *   {
 *     block_id, spreadsheet_token, sheet_id,
 *     range,                  // 实际读取的完整范围（sheet_id!A1:...）
 *     valueRange: { values, ... }  // sheets v2 原样响应数据
 *   }
 */
const {
  createClient,
  getCallOptionsForMode,
  paginateAll,
  writeError,
  writeOutput,
} = require('../lib/client.cjs');

const client = createClient();
const userOpt = getCallOptionsForMode();

function splitEmbeddedToken(rawToken) {
  if (typeof rawToken !== 'string' || !rawToken.includes('_')) return null;
  const idx = rawToken.lastIndexOf('_');
  const head = rawToken.slice(0, idx);
  const tail = rawToken.slice(idx + 1);
  if (!head || !tail) return null;
  return { container: head, inner: tail };
}

function columnIndexToLetter(n) {
  // 1-based → A..Z, AA..ZZ 等
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

async function main() {
  const docId = process.env.DOC_ID;
  if (!docId) { console.error('ERROR: DOC_ID required'); process.exit(1); }

  const all = await paginateAll((pageToken, pageSize) =>
    client.docx.documentBlock.list({
      path: { document_id: docId },
      params: { page_size: pageSize, page_token: pageToken },
    }, userOpt)
  );

  const sheetBlocks = all.filter((b) => b.block_type === 30);
  if (sheetBlocks.length === 0) {
    console.error(JSON.stringify({ error: '文档中未找到嵌入 sheet block (block_type=30)', doc_id: docId }));
    process.exit(1);
  }

  let target;
  if (process.env.BLOCK_ID) {
    target = sheetBlocks.find((b) => b.block_id === process.env.BLOCK_ID);
    if (!target) {
      console.error(JSON.stringify({
        error: `BLOCK_ID ${process.env.BLOCK_ID} 不是文档中的 sheet block`,
        candidates: sheetBlocks.map((b) => b.block_id),
      }));
      process.exit(1);
    }
  } else {
    const nth = process.env.NTH ? Number(process.env.NTH) : 1;
    if (!Number.isInteger(nth) || nth < 1 || nth > sheetBlocks.length) {
      console.error(JSON.stringify({
        error: `NTH=${process.env.NTH} 越界`,
        sheet_block_count: sheetBlocks.length,
      }));
      process.exit(1);
    }
    target = sheetBlocks[nth - 1];
  }

  const parts = splitEmbeddedToken(target.sheet?.token);
  if (!parts) {
    console.error(JSON.stringify({ error: '复合 token 拆解失败', raw_token: target.sheet?.token }));
    process.exit(1);
  }
  const spreadsheetToken = parts.container;
  const sheetId = parts.inner;

  // 计算默认 CELL_RANGE：用 block 自带的 row_size / column_size（如 sheet block 没记录，回退 query_sheets）
  let cellRange = process.env.CELL_RANGE;
  if (!cellRange) {
    let rows = target.sheet?.row_size;
    let cols = target.sheet?.column_size;
    if (!rows || !cols) {
      // 兜底：查 worksheet 元数据（实测 list 出来的 block 一般已含 row_size/column_size，少数老块需要兜底）
      const meta = await client.request({
        method: 'GET',
        url: `/open-apis/sheets/v3/spreadsheets/${spreadsheetToken}/sheets/${sheetId}`,
      }, userOpt);
      const ws = meta?.data?.sheet;
      rows = ws?.grid_properties?.row_count || 10;
      cols = ws?.grid_properties?.column_count || 5;
    }
    cellRange = `A1:${columnIndexToLetter(cols)}${rows}`;
  }
  const range = `${sheetId}!${cellRange}`;

  const res = await client.request({
    method: 'GET',
    url: `/open-apis/sheets/v2/spreadsheets/${spreadsheetToken}/values/${range}`,
    params: { valueRenderOption: process.env.VALUE_RENDER || 'ToString' },
  }, userOpt);

  writeOutput({
    block_id: target.block_id,
    spreadsheet_token: spreadsheetToken,
    sheet_id: sheetId,
    range,
    valueRange: res?.data?.valueRange,
    revision: res?.data?.revision,
  });
}

main().catch(writeError);
