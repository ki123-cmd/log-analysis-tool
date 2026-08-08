/**
 * exchange_user_token.cjs — 用授权码 code 换取 user_access_token / refresh_token
 *
 * ENV:
 *   CODE          — 必需，OAuth 回调中的 code（约 5 分钟有效，单次使用）
 *   OAUTH_MODE    — 可选，oidc（默认，对应 /authen/v1/oidc/access_token）| v1（历史接口 /authen/v1/access_token）
 *   REDIRECT_URI  — 可选；未设时回落到 config.oauthRedirectUri。若授权时使用了带 redirect 的流且平台要求校验则传入
 *
 * SDK 会在请求中自动附带 tenant_access_token（应用身份），与开放平台文档一致。
 * 成功后 token 会写入本地 token 文件；业务脚本在 IFLYTEK_AUTH_MODE=user
 * 或 IFLYTEK_AUTH_MODE=auto（且允许 userAuthExtension）时可直接复用。
 */
const {
  createClient,
  loadConfig,
  writeOutput,
  writeError,
  saveUserAccessTokenFile,
  buildAuthorizeUrlFromConfig,
} = require('../lib/client.cjs');

function resolveExchangeRedirectUri(options = {}) {
  const env = options.env || process.env;
  const cfg = options.cfg || loadConfig();
  return env.REDIRECT_URI || cfg.oauthRedirectUri || undefined;
}

function buildUserAction(title, message, steps) {
  return { title, message, steps };
}

function writeStructuredError(output) {
  console.error(JSON.stringify(output, null, 2));
  process.exit(1);
}

function buildCodeRequiredOutput() {
  const authorizeUrl = buildAuthorizeUrlFromConfig();
  const steps = [
    '推荐：运行 node scripts/auth/oauth_local_callback.cjs，让脚本自动收 code 并换票。',
    '若必须手动换票：先在浏览器完成授权，再把回调 URL 中的 code 作为环境变量 CODE 传给本脚本。',
  ];
  if (authorizeUrl) {
    steps.push('如需手动授权链接，可使用下方 open_url。');
  }
  return {
    error: 'code_required',
    message: '缺少授权码 CODE',
    ...(authorizeUrl ? { authorize_url: authorizeUrl } : {}),
    user_action: {
      ...buildUserAction(
        '需要用户提供授权码',
        '当前脚本需要 OAuth 回调 URL 里的 code 参数，并通过环境变量 CODE 传入；这一步必须由用户在浏览器完成登录授权后产生。',
        steps,
      ),
      ...(authorizeUrl ? { open_url: authorizeUrl } : {}),
    },
  };
}

function buildExchangeApiErrorOutput(raw, options = {}) {
  const redirectUri = options.redirectUri;
  const steps = [
    '确认当前 CODE 来自刚完成的授权回调，且未过期、未被重复使用。',
    '若授权时配置了 redirect_uri，请确保本次换票使用的是同一个 redirect_uri。',
    '若问题持续存在，重新运行 node scripts/auth/oauth_local_callback.cjs 走完整闭环授权。',
  ];
  return {
    error: raw.msg || raw.message,
    code: raw.code,
    data: raw.data,
    ...(redirectUri ? { redirect_uri: redirectUri } : {}),
    user_action: buildUserAction(
      '请检查授权换票参数',
      '换取 user_access_token 失败。最常见原因是 code 已失效，或授权时使用的 redirect_uri 与当前换票参数不一致。',
      steps,
    ),
  };
}

function exitApiError(raw) {
  writeStructuredError(buildExchangeApiErrorOutput(raw, { redirectUri: resolveExchangeRedirectUri() }));
}

async function main() {
  const code = process.env.CODE;
  if (!code) {
    writeStructuredError(buildCodeRequiredOutput());
  }
  const mode = (process.env.OAUTH_MODE || 'oidc').toLowerCase();
  const redirectUri = resolveExchangeRedirectUri();
  const client = createClient();

  const data = {
    grant_type: 'authorization_code',
    code,
    ...(redirectUri ? { redirect_uri: redirectUri } : {}),
  };

  let raw;
  if (mode === 'v1' || mode === 'legacy') {
    raw = await client.authen.accessToken.create({ data });
  } else {
    raw = await client.authen.oidcAccessToken.create({ data });
  }

  if (raw.code !== 0) exitApiError(raw);
  const savedPath = saveUserAccessTokenFile(raw.data);
  writeOutput({
    ...raw.data,
    saved_to: savedPath,
    ...(redirectUri ? { redirect_uri: redirectUri } : {}),
    hint: '已写入 token 文件；后续可用 IFLYTEK_AUTH_MODE=user 运行业务脚本。亦可用环境变量 IFLYTEK_USER_ACCESS_TOKEN 临时覆盖。refresh_user_token.cjs 可刷新',
  });
}

module.exports = {
  resolveExchangeRedirectUri,
  buildCodeRequiredOutput,
  buildExchangeApiErrorOutput,
  main,
};

if (require.main === module) {
  main().catch((err) => writeError(err));
}
