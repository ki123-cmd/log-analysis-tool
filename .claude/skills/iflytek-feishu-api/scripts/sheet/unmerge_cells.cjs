/**
 * unmerge_cells.cjs — 电子表格拆分（取消合并）单元格
 * ENV: SPREADSHEET_TOKEN (必需)
 *      INPUT_JSON / stdin (必需, 格式:
 *        { "range": "sheetId!A1:C1" }
 *      )
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 * NOTE: v2 API, SDK 无直接方法, 使用 client.request()
 *       对应 OpenAPI: POST /open-apis/sheets/v2/spreadsheets/:spreadsheetToken/unmerge_cells
 *       range 范围内若包含未合并的区域将被忽略，仅拆分已合并部分。
 *       DocX 文档内的表格请改用 scripts/docx/merge_table_cells.cjs (ACTION=unmerge)
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spreadsheet_token = process.env.SPREADSHEET_TOKEN;
  if (!spreadsheet_token) { console.error('ERROR: SPREADSHEET_TOKEN required'); process.exit(1); }
  const input = readJsonInput();
  if (!input || !input.range) { console.error('ERROR: INPUT_JSON must have "range" (e.g. sheetId!A1:C1)'); process.exit(1); }
  const res = await client.request({
    method: 'POST',
    url: `/open-apis/sheets/v2/spreadsheets/${spreadsheet_token}/unmerge_cells`,
    data: { range: input.range },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
