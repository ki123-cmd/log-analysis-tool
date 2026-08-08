/**
 * refresh_user_token.cjs — 用 refresh_token 刷新 user_access_token
 *
 * ENV:
 *   REFRESH_TOKEN — 可选；未设时从 .user_access_token.json（或 userAccessTokenFile）读取 refresh_token
 *   OAUTH_MODE    — 可选，oidc（默认）| v1（/authen/v1/refresh_access_token）
 */
const { createClient, writeOutput, writeError, readSavedUserTokenRecord, saveUserAccessTokenFile } = require('../lib/client.cjs');

function exitApiError(raw) {
  console.error(JSON.stringify({ error: raw.msg || raw.message, code: raw.code, data: raw.data }, null, 2));
  process.exit(1);
}

async function main() {
  let refreshToken = process.env.REFRESH_TOKEN;
  if (!refreshToken) {
    const rec = readSavedUserTokenRecord();
    refreshToken = rec?.refresh_token;
  }
  if (!refreshToken) { console.error('ERROR: REFRESH_TOKEN required（或先运行 oauth_local_callback.cjs 生成 .user_access_token.json）'); process.exit(1); }
  const mode = (process.env.OAUTH_MODE || 'oidc').toLowerCase();
  const client = createClient();
  const data = { grant_type: 'refresh_token', refresh_token: refreshToken };

  let raw;
  if (mode === 'v1' || mode === 'legacy') {
    raw = await client.authen.refreshAccessToken.create({ data });
  } else {
    raw = await client.authen.oidcRefreshAccessToken.create({ data });
  }

  if (raw.code !== 0) exitApiError(raw);
  const savedPath = saveUserAccessTokenFile(raw.data);
  writeOutput({
    ...raw.data,
    saved_to: savedPath,
    hint: '已合并写入 token 文件；后续可用 IFLYTEK_AUTH_MODE=user 运行业务脚本。环境变量 IFLYTEK_USER_ACCESS_TOKEN 若已设置仍会优先生效',
  });
}

main().catch((err) => writeError(err));
