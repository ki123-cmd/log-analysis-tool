/**
 * write_range.cjs — 向单个范围写入数据
 * ENV: SPREADSHEET_TOKEN (必需), RANGE (必需, 格式: sheetId!A1:C3)
 *      INPUT_JSON (必需, JSON 文件路径, 内容为二维数组 [[val1, val2], [val3, val4]])
 *      VALUE_INPUT (可选, USER_ENTERED|RAW, 默认 USER_ENTERED)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 * NOTE: v2 API, SDK 无直接方法, 使用 client.request()
 *       ⚠️ 必须传 valueInputOption 参数, 否则写入静默失败(返回空对象但数据未写入)
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spreadsheet_token = process.env.SPREADSHEET_TOKEN;
  const range = process.env.RANGE;
  if (!spreadsheet_token) { console.error('ERROR: SPREADSHEET_TOKEN required'); process.exit(1); }
  if (!range) { console.error('ERROR: RANGE required (e.g. sheetId!E1:E1)'); process.exit(1); }
  const values = readJsonInput(); // 二维数组
  if (!Array.isArray(values)) { console.error('ERROR: INPUT_JSON must be a 2D array, e.g. [["a","b"],["c","d"]]'); process.exit(1); }
  const valueInputOption = process.env.VALUE_INPUT || 'USER_ENTERED';
  const res = await client.request({
    method: 'PUT',
    url: `/open-apis/sheets/v2/spreadsheets/${spreadsheet_token}/values`,
    data: { valueRange: { range, values } },
    params: { valueInputOption },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
