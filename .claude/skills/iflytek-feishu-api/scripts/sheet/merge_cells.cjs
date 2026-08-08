/**
 * merge_cells.cjs — 电子表格合并单元格
 * ENV: SPREADSHEET_TOKEN (必需)
 *      INPUT_JSON / stdin (必需, 格式:
 *        {
 *          "range": "sheetId!A1:C1",
 *          "merge_type": "MERGE_ALL"   // 可选, 默认 MERGE_ALL
 *        }
 *      )
 *      merge_type 可选:
 *        MERGE_ALL     — 合并全部单元格（默认）
 *        MERGE_ROWS    — 按行合并（跨列同行合并）
 *        MERGE_COLUMNS — 按列合并（跨行同列合并）
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 * NOTE: v2 API, SDK 无直接方法, 使用 client.request()
 *       对应 OpenAPI: POST /open-apis/sheets/v2/spreadsheets/:spreadsheetToken/merge_cells
 *       ⚠️ 这是 DocX 表格之外、电子表格(Sheet)专属的合并入口；
 *          DocX 文档内的表格请改用 scripts/docx/merge_table_cells.cjs
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spreadsheet_token = process.env.SPREADSHEET_TOKEN;
  if (!spreadsheet_token) { console.error('ERROR: SPREADSHEET_TOKEN required'); process.exit(1); }
  const input = readJsonInput();
  if (!input || !input.range) { console.error('ERROR: INPUT_JSON must have "range" (e.g. sheetId!A1:C1)'); process.exit(1); }
  const mergeType = String(input.merge_type || input.mergeType || 'MERGE_ALL');
  const ALLOWED = new Set(['MERGE_ALL', 'MERGE_ROWS', 'MERGE_COLUMNS']);
  if (!ALLOWED.has(mergeType)) {
    console.error('ERROR: merge_type 须为 MERGE_ALL | MERGE_ROWS | MERGE_COLUMNS'); process.exit(1);
  }
  const res = await client.request({
    method: 'POST',
    url: `/open-apis/sheets/v2/spreadsheets/${spreadsheet_token}/merge_cells`,
    data: { range: input.range, mergeType },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
