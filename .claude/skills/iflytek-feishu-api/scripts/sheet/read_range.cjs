/**
 * read_range.cjs — 读取单个范围的数据
 * ENV: SPREADSHEET_TOKEN (必需), RANGE (必需, 格式: sheetId!A1:Z10)
 *      VALUE_RENDER (可选, ToString|FormattedValue|UnformattedValue, 默认 ToString)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 * NOTE: v2 API, SDK 无直接方法, 使用 client.request()
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spreadsheet_token = process.env.SPREADSHEET_TOKEN;
  const range = process.env.RANGE;
  if (!spreadsheet_token) { console.error('ERROR: SPREADSHEET_TOKEN required'); process.exit(1); }
  if (!range) { console.error('ERROR: RANGE required (e.g. sheetId!A1:Z10)'); process.exit(1); }
  const valueRenderOption = process.env.VALUE_RENDER || 'ToString';
  const res = await client.request({
    method: 'GET',
    url: `/open-apis/sheets/v2/spreadsheets/${spreadsheet_token}/values/${range}`,
    params: { valueRenderOption },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
