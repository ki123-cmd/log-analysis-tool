/**
 * update_filter.cjs — 更新筛选
 * ENV: SPREADSHEET_TOKEN (必需), SHEET_ID (必需), INPUT_JSON (必需)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spreadsheet_token = process.env.SPREADSHEET_TOKEN;
  const sheet_id = process.env.SHEET_ID;
  if (!spreadsheet_token) { console.error('ERROR: SPREADSHEET_TOKEN required'); process.exit(1); }
  if (!sheet_id) { console.error('ERROR: SHEET_ID required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.sheets.v3.spreadsheetSheetFilter.update({ path: { spreadsheet_token, sheet_id }, data: input }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
