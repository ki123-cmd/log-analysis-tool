/**
 * get_data_validation.cjs — 查询电子表格下拉列表（数据校验）
 * ENV: SPREADSHEET_TOKEN (必需), RANGE (必需, sheetId!E2:E200)
 *      IFLYTEK_AUTH_MODE (可选)
 * NOTE: GET /open-apis/sheets/v2/spreadsheets/:spreadsheetToken/dataValidation
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spreadsheet_token = process.env.SPREADSHEET_TOKEN;
  const range = process.env.RANGE;
  if (!spreadsheet_token || !range) { console.error('ERROR: SPREADSHEET_TOKEN and RANGE required'); process.exit(1); }
  const res = await client.request({
    method: 'GET',
    url: `/open-apis/sheets/v2/spreadsheets/${spreadsheet_token}/dataValidation`,
    params: { range, dataValidationType: 'list' },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
