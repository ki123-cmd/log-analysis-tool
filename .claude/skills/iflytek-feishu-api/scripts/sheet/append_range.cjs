/**
 * append_range.cjs — 向范围追加数据 (在已有数据之后追加行)
 * ENV: SPREADSHEET_TOKEN (必需), RANGE (必需, 格式: sheetId!A1:E1 指定列范围)
 *      INPUT_JSON (必需, JSON 文件路径, 内容为二维数组 [[val1, val2, ...], ...])
 *      VALUE_INPUT (可选, USER_ENTERED|RAW, 默认 USER_ENTERED)
 *      INSERT_DATA (可选, OVERWRITE|INSERT_ROWS, 默认 INSERT_ROWS)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 * NOTE: v2 API, SDK 无直接方法, 使用 client.request()
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spreadsheet_token = process.env.SPREADSHEET_TOKEN;
  const range = process.env.RANGE;
  if (!spreadsheet_token) { console.error('ERROR: SPREADSHEET_TOKEN required'); process.exit(1); }
  if (!range) { console.error('ERROR: RANGE required (e.g. sheetId!A1:E1)'); process.exit(1); }
  const values = readJsonInput();
  if (!Array.isArray(values)) { console.error('ERROR: INPUT_JSON must be a 2D array'); process.exit(1); }
  const valueInputOption = process.env.VALUE_INPUT || 'USER_ENTERED';
  const insertDataOption = process.env.INSERT_DATA || 'INSERT_ROWS';
  const res = await client.request({
    method: 'POST',
    url: `/open-apis/sheets/v2/spreadsheets/${spreadsheet_token}/values_append`,
    data: { valueRange: { range, values } },
    params: { valueInputOption, insertDataOption },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
