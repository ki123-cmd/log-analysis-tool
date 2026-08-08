/**
 * authorize_url.cjs — 生成用户 OAuth 授权页 URL（浏览器打开后回调携带 code）
 *
 * ENV:
 *   REDIRECT_URI — 可选，未设时使用 config 的 oauthRedirectUri / IFLYTEK_OAUTH_REDIRECT_URI
 *   SCOPE        — 可选，未设时可使用 config 的 oauthScope
 *   STATE        — 可选，防 CSRF，回调原样带回
 *   PROMPT       — 可选，未设时可使用 config 的 oauthPrompt
 *   ALLOW_STANDALONE_LOCAL_AUTH_URL=1 — 重定向为 localhost 时仍只打印 URL（高级；须自行保证回调可处理或用手动 CODE 换票）
 *
 * 文档：https://open.xfchat.iflytek.com/document/ukTMukTMukTM/uMTNz4yM1MjLzUzM（及同系列「获取 user_access_token」说明）
 */
const { loadConfig, buildOAuthAuthorizeUrl, printAuthorizeUrlForUser, writeOutput } = require('../lib/client.cjs');

function isLocalhostRedirect(uri) {
  try {
    const h = new URL(uri).hostname;
    return h === 'localhost' || h === '127.0.0.1' || h === '[::1]';
  } catch {
    return false;
  }
}

async function main() {
  const cfg = loadConfig();
  const redirectUri = process.env.REDIRECT_URI || cfg.oauthRedirectUri;
  if (!redirectUri) { console.error('ERROR: REDIRECT_URI or oauthRedirectUri in config / IFLYTEK_OAUTH_REDIRECT_URI required'); process.exit(1); }
  if (!cfg.appId) { console.error('ERROR: appId not found in config / IFLYTEK_APP_ID'); process.exit(1); }

  if (isLocalhostRedirect(redirectUri) && process.env.ALLOW_STANDALONE_LOCAL_AUTH_URL !== '1') {
    console.error('');
    console.error('ERROR: 重定向地址指向本机（localhost / 127.0.0.1）时，不能只用本脚本打印链接。');
    console.error('浏览器跳转到 http://localhost:.../callback 时，必须先有进程在监听该端口，否则会「无法连接」或无人处理 code。');
    console.error('');
    console.error('请改用（并保持该终端窗口打开直到授权完成）：');
    console.error('  node scripts/auth/oauth_local_callback.cjs');
    console.error('');
    console.error('该脚本会先启动 HTTP 服务，再打印/自动打开授权链接；回调到达后即可换票。');
    console.error('若你已拿到 code 仅需换票，可： CODE=\'...\' node scripts/auth/exchange_user_token.cjs');
    console.error('');
    console.error('高级：若你明确只要 URL、自己会先起监听，可设置 ALLOW_STANDALONE_LOCAL_AUTH_URL=1 再运行本脚本。');
    console.error('');
    process.exit(1);
  }
  const url = buildOAuthAuthorizeUrl({
    appId: cfg.appId,
    redirectUri,
    accountsBase: cfg.accountsBase,
    scope: process.env.SCOPE || cfg.oauthScope || undefined,
    state: process.env.STATE,
    prompt: process.env.PROMPT || cfg.oauthPrompt || undefined,
  });
  printAuthorizeUrlForUser(url, '【i讯飞 用户授权】请让用户在本机浏览器打开下面链接完成登录授权：');
  writeOutput({
    authorize_url: url,
    accounts_base: cfg.accountsBase,
    hint: '浏览器打开 authorize_url，用户同意后跳转至 REDIRECT_URI 并附带 code 参数；再用 exchange_user_token.cjs 换 token',
  });
}

main();
