/**
 * get_spreadsheet.cjs — 获取电子表格信息
 * ENV: SPREADSHEET_TOKEN (必需)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spreadsheet_token = process.env.SPREADSHEET_TOKEN;
  if (!spreadsheet_token) { console.error('ERROR: SPREADSHEET_TOKEN required'); process.exit(1); }
  const res = await client.sheets.v3.spreadsheet.get({ path: { spreadsheet_token } }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
