/**
 * insert_dimension.cjs — 电子表格插入行/列
 * ENV: SPREADSHEET_TOKEN (必需)
 *      INPUT_JSON / stdin (必需):
 *        {
 *          "sheetId": "da3af9",
 *          "majorDimension": "ROWS",   // ROWS | COLUMNS, 默认 ROWS
 *          "startIndex": 0,             // 0-based, 从此位置前插入
 *          "endIndex": 1,               // startIndex+插入数量
 *          "inheritStyle": null          // 可选: BEFORE | AFTER | null(不继承)
 *        }
 *      IFLYTEK_AUTH_MODE (可选)
 * NOTE: v2 API, 使用 client.request()
 *       POST /open-apis/sheets/v2/spreadsheets/:spreadsheetToken/insert_dimension_range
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
  const dimension = {
    sheetId: input.sheetId,
    majorDimension: input.majorDimension || 'ROWS',
    startIndex: input.startIndex,
    endIndex: input.endIndex,
  };
  const data = { dimension };
  if (input.inheritStyle) data.inheritStyle = input.inheritStyle;
  const res = await client.request({
    method: 'POST',
    url: `/open-apis/sheets/v2/spreadsheets/${spreadsheet_token}/insert_dimension_range`,
    data,
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
