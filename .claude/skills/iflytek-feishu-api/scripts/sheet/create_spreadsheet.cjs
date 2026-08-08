/**
 * create_spreadsheet.cjs — 创建电子表格
 * ENV: SHEET_TITLE (可选，与多维表格的 APP_NAME 类似) 或 INPUT_JSON (可选, {title, folder_token?}，二者至少一种需给出 title)
 *      FOLDER_TOKEN (可选), IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *      LINK_SHARE / NEW_OWNER / OWNER_TYPE (可选，覆盖 config)
 *
 * 创建后自动执行（基于 config.json 配置）：
 *   - defaultLinkShare: 设置链接分享权限（如 tenant_readable）
 *   - defaultOwner: 转移所有者（如 mplei@iflytek.com）
 */
const {
  createClient,
  getCallOptionsForMode,
  loadConfig,
  resolveFolderToken,
  shouldSkipDefaultOwnerTransfer,
  sleep,
  readJsonInput,
  writeError,
  writeOutput,
} = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();
const config = loadConfig();

async function main() {
  let data;
  const titleEnv = process.env.SHEET_TITLE;
  if (titleEnv) {
    data = { title: titleEnv };
  } else {
    data = readJsonInput();
  }
  if (!data || typeof data !== 'object' || !data.title) {
    console.error('ERROR: title required: set SHEET_TITLE or pass INPUT_JSON with { "title": "..." }');
    process.exit(1);
  }
  // 优先级: data.folder_token (来自 JSON 显式传入) > env FOLDER_TOKEN > config.defaultFolderToken
  // 所有路径若都未提供则不附带 folder_token，由飞书侧落到根目录（与改造前一致）
  if (!data.folder_token) {
    const folderToken = resolveFolderToken(process.env.FOLDER_TOKEN);
    if (folderToken) data.folder_token = folderToken;
  }

  const res = await client.sheets.v3.spreadsheet.create({ data }, userOpt);
  const sheet = res?.data?.spreadsheet;
  if (!sheet?.spreadsheet_token) { console.error('Failed:', JSON.stringify(res, null, 2)); process.exit(1); }
  const spreadsheetToken = sheet.spreadsheet_token;

  const result = {
    spreadsheet_token: spreadsheetToken,
    title: sheet.title,
    folder_token: sheet.folder_token || '',
    url: sheet.url || `https://yf2ljykclb.xfchat.iflytek.com/sheets/${spreadsheetToken}`,
  };

  const linkShare = process.env.LINK_SHARE || config.defaultLinkShare;
  if (linkShare) {
    await sleep(200);
    try {
      await client.drive.v1.permissionPublic.patch({
        path: { token: spreadsheetToken },
        params: { type: 'sheet' },
        data: { link_share_entity: linkShare },
      }, userOpt);
      result.link_share = linkShare;
    } catch (e) {
      result.link_share_error = e?.response?.data?.msg || e.message;
    }
  }

  const newOwner = process.env.NEW_OWNER || config.defaultOwner;
  const ownerType = process.env.OWNER_TYPE || config.defaultOwnerType || 'email';
  if (newOwner) {
    if (shouldSkipDefaultOwnerTransfer({ requestOptions: userOpt })) {
      result.owner_skipped_reason = '当前以用户身份创建，默认保持当前登录用户为所有者，不自动转移';
    } else {
      await sleep(200);
      try {
        await client.drive.v1.permissionMember.transferOwner({
          path: { token: spreadsheetToken },
          params: { type: 'sheet' },
          data: {
            member_type: ownerType,
            member_id: newOwner,
          },
        }, userOpt);
        result.owner = newOwner;
      } catch (e) {
        result.owner_error = e?.response?.data?.msg || e.message;
      }
    }
  }

  result.hints = {
    query_sheets: `SPREADSHEET_TOKEN='${spreadsheetToken}' node scripts/sheet/query_sheets.cjs`,
    read_range: `SPREADSHEET_TOKEN='${spreadsheetToken}' RANGE='sheetId!A1:Z10' node scripts/sheet/read_range.cjs`,
    write_range: `SPREADSHEET_TOKEN='${spreadsheetToken}' RANGE='sheetId!A1:B2' node scripts/sheet/write_range.cjs <<'EOF'\n[["列1","列2"],["值1","值2"]]\nEOF`,
    batch_write: `SPREADSHEET_TOKEN='${spreadsheetToken}' node scripts/sheet/batch_write_range.cjs <<'EOF'\n[{"range":"sheetId!A1:B1","values":[["a","b"]]}]\nEOF`,
    range_note: 'RANGE 中 sheetId 可用 query_sheets 返回的 sheet_id',
  };

  writeOutput(result);
}
main().catch(writeError);
