/**
 * sheets_batch_update.cjs — 电子表格工作表批量管理（增/删/改工作表属性）
 * ENV: SPREADSHEET_TOKEN (必需)
 *      INPUT_JSON / stdin (必需): { "requests": [ ... ] }
 *        requests 支持 addSheet / deleteSheet / updateSheet / copySheet
 *        例:
 *          { "updateSheet": { "properties": { "sheetId": "da3af9", "title": "01专项计划", "index": 0, "frozenRowCount": 2, "frozenColCount": 4 } } }
 *          { "addSheet": { "properties": { "title": "02业务周报", "index": 1 } } }
 *      IFLYTEK_AUTH_MODE (可选: tenant / user / auto)
 * NOTE: v2 API, SDK 无直接方法, 使用 client.request()
 *       对应 OpenAPI: POST /open-apis/sheets/v2/spreadsheets/:spreadsheetToken/sheets_batch_update
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spreadsheet_token = process.env.SPREADSHEET_TOKEN;
  if (!spreadsheet_token) { console.error('ERROR: SPREADSHEET_TOKEN required'); process.exit(1); }
  const input = readJsonInput();
  if (!input || !Array.isArray(input.requests) || input.requests.length === 0) {
    console.error('ERROR: INPUT_JSON must have non-empty "requests" array'); process.exit(1);
  }
  const res = await client.request({
    method: 'POST',
    url: `/open-apis/sheets/v2/spreadsheets/${spreadsheet_token}/sheets_batch_update`,
    data: { requests: input.requests },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
