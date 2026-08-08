/**
 * batch_write_range.cjs — 向多个范围批量写入数据
 * ENV: SPREADSHEET_TOKEN (必需)
 *      INPUT_JSON (必需, JSON 文件路径, 格式:
 *        [
 *          { "range": "sheetId!A1:B2", "values": [["a","b"],["c","d"]] },
 *          { "range": "sheetId2!E1:E1", "values": [["耗时"]] }
 *        ]
 *      )
 *      VALUE_INPUT (可选, USER_ENTERED|RAW, 默认 USER_ENTERED)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 * NOTE: v2 API, SDK 无直接方法, 使用 client.request()
 *       ⚠️ 必须传 valueInputOption 参数, 否则写入静默失败
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spreadsheet_token = process.env.SPREADSHEET_TOKEN;
  if (!spreadsheet_token) { console.error('ERROR: SPREADSHEET_TOKEN required'); process.exit(1); }
  const valueRanges = readJsonInput(); // array of { range, values }
  if (!Array.isArray(valueRanges)) { console.error('ERROR: INPUT_JSON must be array of {range, values}'); process.exit(1); }
  const valueInputOption = process.env.VALUE_INPUT || 'USER_ENTERED';
  const res = await client.request({
    method: 'POST',
    url: `/open-apis/sheets/v2/spreadsheets/${spreadsheet_token}/values_batch_update`,
    data: { valueRanges },
    params: { valueInputOption },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
