/**
 * set_data_validation.cjs — 电子表格设置下拉列表（数据校验）
 * ENV: SPREADSHEET_TOKEN (必需)
 *      INPUT_JSON / stdin (必需):
 *        {
 *          "range": "sheetId!E2:E200",
 *          "values": ["未开始","进行中","阻塞","已完成"],
 *          "multipleValues": false,       // 可选, 默认 false
 *          "highlightValidData": false,   // 可选, 默认 false
 *          "colors": ["#F4CCCC", ...]     // 可选, 与 values 对应
 *        }
 *      IFLYTEK_AUTH_MODE (可选: tenant / user / auto)
 * NOTE: v2 API, SDK 无直接方法, 使用 client.request()
 *       对应 OpenAPI: POST /open-apis/sheets/v2/spreadsheets/:spreadsheetToken/dataValidation
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spreadsheet_token = process.env.SPREADSHEET_TOKEN;
  if (!spreadsheet_token) { console.error('ERROR: SPREADSHEET_TOKEN required'); process.exit(1); }
  const input = readJsonInput();
  if (!input || !input.range || !Array.isArray(input.values) || input.values.length === 0) {
    console.error('ERROR: INPUT_JSON must have "range" and non-empty "values" array'); process.exit(1);
  }
  const options = {
    multipleValues: input.multipleValues === true,
    highlightValidData: input.highlightValidData === true,
  };
  if (options.highlightValidData && Array.isArray(input.colors)) {
    options.colors = input.colors;
  }
  const res = await client.request({
    method: 'POST',
    url: `/open-apis/sheets/v2/spreadsheets/${spreadsheet_token}/dataValidation`,
    data: {
      range: input.range,
      dataValidationType: 'list',
      dataValidation: {
        conditionValues: input.values,
        options,
      },
    },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
