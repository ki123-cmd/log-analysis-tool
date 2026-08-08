/**
 * delete_dimension.cjs — 电子表格删除行/列
 * ENV: SPREADSHEET_TOKEN (必需)
 *      INPUT_JSON / stdin (必需):
 *        { "sheetId": "xxx", "majorDimension": "ROWS", "startIndex": 1, "endIndex": 2 }
 *        majorDimension: ROWS | COLUMNS (默认 ROWS)
 *        删除 [startIndex, endIndex) 半开区间(0-based)
 *      IFLYTEK_AUTH_MODE (可选)
 * NOTE: v2 API, DELETE /open-apis/sheets/v2/spreadsheets/:spreadsheetToken/dimension_range
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spreadsheet_token = process.env.SPREADSHEET_TOKEN;
  if (!spreadsheet_token) { console.error('ERROR: SPREADSHEET_TOKEN required'); process.exit(1); }
  const input = readJsonInput();
  if (!input || !input.sheetId || input.startIndex == null || input.endIndex == null) {
    console.error('ERROR: INPUT_JSON must have sheetId, startIndex, endIndex'); process.exit(1);
  }
  const res = await client.request({
    method: 'DELETE',
    url: `/open-apis/sheets/v2/spreadsheets/${spreadsheet_token}/dimension_range`,
    data: {
      dimension: {
        sheetId: input.sheetId,
        majorDimension: input.majorDimension || 'ROWS',
        startIndex: input.startIndex,
        endIndex: input.endIndex,
      },
    },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
