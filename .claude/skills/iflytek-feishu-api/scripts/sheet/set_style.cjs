/**
 * set_style.cjs — 设置单元格样式
 * ENV: SPREADSHEET_TOKEN (必需)
 *      INPUT_JSON (必需, JSON 文件路径, 格式:
 *        {
 *          "range": "sheetId!A1:B2",
 *          "style": {
 *            "bold": true,
 *            "fontSize": 12,
 *            "foreColor": "#FF0000",
 *            "backColor": "#F5F5F5",
 *            "hAlign": 0,
 *            "vAlign": 0
 *          }
 *        }
 *      )
 *      style 字段参考:
 *        bold (boolean), italic (boolean), fontSize (number, 单位pt),
 *        foreColor (string, 字体色), backColor (string, 背景色),
 *        hAlign (0=左 1=中 2=右), vAlign (0=上 1=中 2=下),
 *        borderType (FULL_BORDER|OUTER_BORDER|INNER_BORDER|NO_BORDER|LEFT_BORDER|...),
 *        borderColor (string), clean (boolean, 清除样式)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 * NOTE: v2 API, SDK 无直接方法, 使用 client.request()
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spreadsheet_token = process.env.SPREADSHEET_TOKEN;
  if (!spreadsheet_token) { console.error('ERROR: SPREADSHEET_TOKEN required'); process.exit(1); }
  const input = readJsonInput(); // { range, style }
  if (!input.range || !input.style) { console.error('ERROR: INPUT_JSON must have "range" and "style"'); process.exit(1); }
  const res = await client.request({
    method: 'PUT',
    url: `/open-apis/sheets/v2/spreadsheets/${spreadsheet_token}/style`,
    data: { appendStyle: { range: input.range, style: input.style } },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
