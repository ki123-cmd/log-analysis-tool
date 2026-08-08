'use strict';

const fs = require('fs');
const path = require('path');
const { execSync, spawnSync } = require('child_process');

// 支持全局安装的 node-sdk：本地找不到时自动查找全局 node_modules
let sdkPath;
try {
  sdkPath = require.resolve('@larksuiteoapi/node-sdk');
} catch {
  const globalRoot = execSync('npm root -g', { encoding: 'utf-8' }).trim();
  sdkPath = path.join(globalRoot, '@larksuiteoapi/node-sdk');
}
const larkSdk = require(sdkPath);
const { Client } = larkSdk;

/**
 * Shared client utilities for iflytek-feishu-api scripts.
 * Extracts common patterns: client creation, pagination, revision lookup, I/O helpers.
 */

/**
 * 技能根目录（其下应有 config.json、scripts/…）。
 * 默认 = 本文件所在目录向上两级（scripts/lib → 仓库根）。
 * 多副本时（如 ~/.claude/skills/… 与 D:\project\… 各一份）：请设 IFLYTEK_SKILL_ROOT 或 IFLYTEK_REPO_ROOT 指向你正在编辑的那份，否则会读错 config、旧 token，子进程也会启动另一份里的 oauth_local_callback.cjs。
 */
function resolveSkillRootDir() {
  const raw = process.env.IFLYTEK_SKILL_ROOT || process.env.IFLYTEK_REPO_ROOT;
  if (raw && String(raw).trim()) return path.resolve(String(raw).trim());
  return path.resolve(__dirname, '../..');
}

const SKILL_ROOT_DIR = resolveSkillRootDir();
const CONFIG_PATH = path.join(SKILL_ROOT_DIR, 'config.json');

// 自动设置代理绕过（私有飞书实例必须绕过代理）
const BYPASS_HOSTS = 'localhost,127.0.0.1,xfchat.iflytek.com,open.xfchat.iflytek.com';
if (!process.env.NO_PROXY) process.env.NO_PROXY = BYPASS_HOSTS;
if (!process.env.no_proxy) process.env.no_proxy = BYPASS_HOSTS;
// 清除可能干扰的代理设置
for (const k of ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy']) {
  if (process.env[k] && !process.env[k].includes('xfchat')) process.env[k] = '';
}

/**
 * 授权页域名：open.xxx → accounts.xxx（与开放平台文档「获取 user_access_token」流程一致）
 * @param {string} [domain]
 */
function defaultAccountsBase(domain) {
  const d = domain || 'https://open.xfchat.iflytek.com';
  try {
    const u = new URL(d);
    if (u.hostname.startsWith('open.')) {
      return `${u.protocol}//${u.hostname.replace(/^open\./, 'accounts.')}`;
    }
  } catch {}
  return 'https://accounts.feishu.cn';
}

/**
 * 环境变量三态布尔：显式 1/true/yes 为真，0/false/no 为假，未设置则用 fileVal，再默认 defaultVal
 * @param {string} envName
 * @param {boolean|undefined} fileVal
 * @param {boolean} [defaultVal=false]
 */
function envTriBool(envName, fileVal, defaultVal = false) {
  const v = process.env[envName];
  if (v === '1' || v === 'true' || v === 'yes') return true;
  if (v === '0' || v === 'false' || v === 'no') return false;
  if (typeof fileVal === 'boolean') return fileVal;
  return defaultVal;
}

/**
 * 加载配置。优先级：环境变量 > config.json
 */
function loadConfig() {
  let fileConfig = {};
  if (fs.existsSync(CONFIG_PATH)) {
    fileConfig = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
  }
  const domain = process.env.IFLYTEK_DOMAIN || fileConfig.domain || 'https://open.xfchat.iflytek.com';
  return {
    appId: process.env.IFLYTEK_APP_ID || fileConfig.appId,
    appSecret: process.env.IFLYTEK_APP_SECRET || fileConfig.appSecret,
    domain,
    accountsBase: process.env.IFLYTEK_ACCOUNTS_BASE || fileConfig.accountsBase || defaultAccountsBase(domain),
    /** 用户授权扩展：为 true 时，已设置 IFLYTEK_USER_ACCESS_TOKEN 的脚本才以用户身份调 API */
    userAuthExtension: envTriBool('IFLYTEK_USER_AUTH_EXTENSION', fileConfig.userAuthExtension, false),
    /** OAuth 重定向地址，须与开放平台应用配置完全一致；用于生成登录授权页 URL */
    oauthRedirectUri: process.env.IFLYTEK_OAUTH_REDIRECT_URI || fileConfig.oauthRedirectUri || '',
    oauthScope: process.env.IFLYTEK_OAUTH_SCOPE || fileConfig.oauthScope || '',
    oauthPrompt: process.env.IFLYTEK_OAUTH_PROMPT || fileConfig.oauthPrompt || '',
    defaultAuthMode: fileConfig.defaultAuthMode || 'tenant',
    /** 用户 token 落盘路径（相对技能根目录）；oauth_local_callback 成功后写入，各脚本优先于环境变量缺失时读取 */
    userAccessTokenFile: fileConfig.userAccessTokenFile,
    defaultLinkShare: fileConfig.defaultLinkShare,
    defaultOwner: fileConfig.defaultOwner,
    defaultOwnerType: fileConfig.defaultOwnerType || 'email',
    /** 可选。所有读取 FOLDER_TOKEN 的创建/复制/移动类脚本未显式传环境变量时的默认目标文件夹 */
    defaultFolderToken: fileConfig.defaultFolderToken,
  };
}

/**
 * 解析创建/复制/移动等脚本的目标 folder_token。
 * 优先级：环境变量值 > config.defaultFolderToken > undefined（落到根目录）
 *
 * 设计动机：避免每次创建文档/表格/多维表格都手动 `FOLDER_TOKEN=fldXXX`，
 * 用户可在 config.json 配 `defaultFolderToken` 一次生效；环境变量仍可单次覆盖。
 *
 * 返回 undefined 时调用方应当**不要**在请求 data 里塞 folder_token 字段，
 * 多数飞书 API 不传该字段即落用户/租户根目录，保留与改造前一致的行为。
 *
 * @param {string|undefined|null} envValue — 通常传 process.env.FOLDER_TOKEN
 * @returns {string|undefined}
 */
function resolveFolderToken(envValue) {
  if (envValue != null) {
    const trimmed = String(envValue).trim();
    if (trimmed) return trimmed;
  }
  const cfg = loadConfig();
  const fromCfg = cfg && cfg.defaultFolderToken;
  if (fromCfg != null) {
    const trimmed = String(fromCfg).trim();
    if (trimmed) return trimmed;
  }
  return undefined;
}

const AUTH_MODES = new Set(['tenant', 'user', 'auto']);

function normalizeAuthMode(rawMode) {
  const mode = String(rawMode || '').trim().toLowerCase();
  return AUTH_MODES.has(mode) ? mode : null;
}

/**
 * 解析当前脚本的认证模式。
 * 优先级：IFLYTEK_AUTH_MODE > config.defaultAuthMode > tenant
 * @param {{ env?: NodeJS.ProcessEnv, cfg?: object }} [options]
 * @returns {'tenant'|'user'|'auto'}
 */
function resolveAuthMode(options = {}) {
  const env = options.env || process.env;
  const cfg = options.cfg || loadConfig();
  return normalizeAuthMode(env.IFLYTEK_AUTH_MODE)
    || normalizeAuthMode(cfg.defaultAuthMode)
    || 'tenant';
}

/**
 * 当用户频繁访问“仅本人可见”资源时，给出更适合的默认认证配置建议。
 * @param {{ authMode?: string, userAuthExtension?: boolean }} [options]
 * @returns {object|null}
 */
function buildUserVisibleResourceConfigSuggestion(options = {}) {
  const authMode = normalizeAuthMode(options.authMode) || 'tenant';
  const ext = !!options.userAuthExtension;
  if (ext && (authMode === 'auto' || authMode === 'user')) return null;
  return {
    scenario: 'frequent_user_visible_resources',
    message: '若频繁访问用户可见资源，建议开启 userAuthExtension，并将 defaultAuthMode 设为 auto（推荐）或 user。',
    recommended_config: {
      userAuthExtension: true,
      defaultAuthMode: ['auto', 'user'],
    },
    preferred_default_auth_mode: 'auto',
    alternative_default_auth_mode: 'user',
    why: {
      auto: '有本地 user token 时自动走用户身份；没有 token 时仍回退到 tenant，适合大多数场景。',
      user: '若你明确大多数脚本都应默认走用户身份，可直接设为 user。',
    },
    one_off_override: '单次任务仍可继续使用 IFLYTEK_AUTH_MODE=user 临时覆盖，无需立即修改配置。',
  };
}

/**
 * 开启用户授权模式时，创建类脚本默认保持当前登录用户为所有者，
 * 避免创建后再对同一身份做一次无意义的 owner 转移。
 * @param {{ requestOptions?: object, authMode?: string, env?: NodeJS.ProcessEnv, cfg?: object, resolveExistingUserToken?: Function }} [options]
 * @returns {boolean}
 */
function shouldSkipDefaultOwnerTransfer(options = {}) {
  if (Object.prototype.hasOwnProperty.call(options, 'requestOptions')) {
    return !!options.requestOptions;
  }
  const cfg = options.cfg || loadConfig();
  const authMode = options.authMode || resolveAuthMode({ env: options.env, cfg });
  if (authMode === 'tenant') return false;
  if (authMode === 'user') return true;
  if (!cfg.userAuthExtension) return false;
  const resolveExistingUserToken = options.resolveExistingUserToken || (() => obtainValidPersistedUserTokenSync(() => cfg));
  return !!resolveExistingUserToken();
}

/**
 * Create a Lark SDK Client instance. Reads from config.json, env vars override.
 * @returns {Client}
 */
function createClient() {
  const { appId, appSecret, domain } = loadConfig();
  if (!appId || !appSecret) {
    console.error('ERROR: appId/appSecret not found. Set env vars or create config.json');
    process.exit(1);
  }
  const stderrLogger = {
    error: (...a) => console.error('[error]:', ...a),
    warn:  (...a) => console.error('[warn]:',  ...a),
    info:  (...a) => console.error('[info]:',  ...a),
    debug: (...a) => console.error('[debug]:', ...a),
    trace: (...a) => console.error('[trace]:', ...a),
  };
  return new Client({ appId, appSecret, domain, logger: stderrLogger });
}

/**
 * 用户 token 存储文件绝对路径（勿提交 git）
 */
function getUserTokenStoragePath() {
  if (process.env.IFLYTEK_USER_TOKEN_FILE) {
    return path.resolve(process.env.IFLYTEK_USER_TOKEN_FILE);
  }
  const cfg = loadConfig();
  const rel = cfg.userAccessTokenFile || '.user_access_token.json';
  return path.isAbsolute(rel) ? rel : path.join(SKILL_ROOT_DIR, rel);
}

/**
 * 读取本地保存的 user_access_token 记录（oauth_local_callback / refresh 写入）
 * @returns {object|null}
 */
function readSavedUserTokenRecord() {
  const p = getUserTokenStoragePath();
  if (!fs.existsSync(p)) return null;
  try {
    return JSON.parse(fs.readFileSync(p, 'utf-8'));
  } catch {
    return null;
  }
}

/**
 * 合并写入用户 token 文件
 * @param {object} tokenPayload — access_token、refresh_token 等
 * @returns {string} 写入的文件路径
 */
function saveUserAccessTokenFile(tokenPayload) {
  const p = getUserTokenStoragePath();
  const prev = readSavedUserTokenRecord() || {};
  const out = {
    ...prev,
    ...tokenPayload,
    access_token: tokenPayload.access_token ?? prev.access_token,
    refresh_token: tokenPayload.refresh_token ?? prev.refresh_token,
    expires_in: tokenPayload.expires_in ?? prev.expires_in,
    token_type: tokenPayload.token_type ?? prev.token_type,
    saved_at: new Date().toISOString(),
  };
  fs.writeFileSync(p, JSON.stringify(out, null, 2), 'utf-8');
  return p;
}

/** 设为 1/true 时打印授权维护细节（默认安静，避免干扰用户） */
function authVerbose() {
  return envTriBool('IFLYTEK_AUTH_VERBOSE', undefined, false);
}

function authDebugLog(...args) {
  if (authVerbose()) console.error('[iflytek-feishu-api:auth]', ...args);
}

function parseScopeList(scopeStr) {
  if (!scopeStr || typeof scopeStr !== 'string') return [];
  return scopeStr.split(/\s+/).map((s) => s.trim()).filter(Boolean);
}

/**
 * 已保存的 scope 是否覆盖 config.oauthScope 中声明的每一项（空格分隔）
 */
function savedScopesSatisfyConfig(savedScopeStr, oauthScopeConfigStr) {
  const required = parseScopeList(oauthScopeConfigStr);
  if (required.length === 0) return true;
  const savedSet = new Set(parseScopeList(savedScopeStr));
  return required.every((r) => savedSet.has(r));
}

function clearSavedUserTokenFile() {
  try {
    const p = getUserTokenStoragePath();
    if (fs.existsSync(p)) fs.unlinkSync(p);
  } catch (_) {
    /* ignore */
  }
}

const REFRESH_BUFFER_SEC = 120;

function shouldProactivelyRefreshToken(rec) {
  if (!rec?.access_token || !rec.refresh_token) return false;
  const expSec = Number(rec.expires_in);
  if (!Number.isFinite(expSec) || expSec <= 0) return false;
  const savedAt = rec.saved_at ? Date.parse(rec.saved_at) : NaN;
  if (!Number.isFinite(savedAt)) return false;
  const expireAt = savedAt + expSec * 1000;
  return Date.now() >= expireAt - REFRESH_BUFFER_SEC * 1000;
}

function runRefreshUserTokenSubprocessSync() {
  const scriptPath = path.join(SKILL_ROOT_DIR, 'scripts', 'auth', 'refresh_user_token.cjs');
  if (!fs.existsSync(scriptPath)) return false;
  const r = spawnSync(process.execPath, [scriptPath], {
    cwd: SKILL_ROOT_DIR,
    env: { ...process.env },
    stdio: authVerbose() ? 'inherit' : 'pipe',
  });
  return r.status === 0;
}

/**
 * 返回可用的 access_token 字符串，或 null（需重新授权）
 */
function reconcilePersistedUserTokenRecord(rec, cfg) {
  if (!rec?.access_token) return null;
  if (!savedScopesSatisfyConfig(rec.scope, cfg.oauthScope)) {
    clearSavedUserTokenFile();
    authDebugLog('本地 token 的 scope 与 config.oauthScope 不一致，已自动清除，将走重新授权');
    return null;
  }
  if (shouldProactivelyRefreshToken(rec)) {
    authDebugLog('access_token 即将过期，尝试用 refresh_token 静默刷新…');
    if (runRefreshUserTokenSubprocessSync()) {
      const next = readSavedUserTokenRecord();
      if (next?.access_token) return String(next.access_token);
    }
  }
  return String(rec.access_token);
}

function obtainValidPersistedUserTokenSync(loadAuthConfigFn) {
  if (process.env.IFLYTEK_USER_ACCESS_TOKEN) {
    return String(process.env.IFLYTEK_USER_ACCESS_TOKEN);
  }
  const cfg = loadAuthConfigFn();
  const rec = readSavedUserTokenRecord();
  return reconcilePersistedUserTokenRecord(rec, cfg);
}

function resolveUserAccessToken() {
  if (process.env.IFLYTEK_USER_ACCESS_TOKEN) return String(process.env.IFLYTEK_USER_ACCESS_TOKEN);
  const rec = readSavedUserTokenRecord();
  return rec?.access_token ? String(rec.access_token) : null;
}

function isLocalOAuthRedirect(uri) {
  if (!uri) return false;
  try {
    const host = new URL(uri).hostname;
    return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  } catch {
    return false;
  }
}

function shouldAutoStartLocalAuth(cfg) {
  const autoEnabled = envTriBool('IFLYTEK_AUTO_USER_AUTH', undefined, true);
  return autoEnabled && isLocalOAuthRedirect(cfg?.oauthRedirectUri);
}

function getLocalAuthCallbackScriptPath() {
  return path.join(SKILL_ROOT_DIR, 'scripts', 'auth', 'oauth_local_callback.cjs');
}

function startLocalAuthFlowSync() {
  const scriptPath = getLocalAuthCallbackScriptPath();
  if (!fs.existsSync(scriptPath)) {
    return { status: 1, error: new Error('缺少本地 OAuth 回调脚本: ' + scriptPath) };
  }
  if (authVerbose()) {
    console.error('');
    console.error('检测到缺少 user_access_token，正在启动本地 OAuth 回调闭环...');
    console.error('当前业务脚本会等待授权完成，成功后自动继续执行。');
    console.error('');
    console.error('[iflytek-feishu-api] 技能根目录（config / .user_access_token.json / 回调脚本）: ' + SKILL_ROOT_DIR);
    if (process.env.IFLYTEK_SKILL_ROOT || process.env.IFLYTEK_REPO_ROOT) {
      console.error('（由 IFLYTEK_SKILL_ROOT 或 IFLYTEK_REPO_ROOT 指定）');
    }
    console.error('');
  } else {
    console.error('[i讯飞] 需要登录授权，已启动本机回调（请在浏览器中完成登录）…');
  }
  const result = spawnSync(process.execPath, [scriptPath], {
    cwd: SKILL_ROOT_DIR,
    env: { ...process.env },
    stdio: 'inherit',
  });
  return result;
}

function ensureUserAccessTokenSync(options = {}) {
  const loadAuthConfig = options.loadAuthConfig || loadConfig;
  const startLocalAuthFlow = options.startLocalAuthFlow || startLocalAuthFlowSync;
  const exitWithHelp = options.exitWithHelp || exitWithUserAuthHelp;

  const hasInjectedResolver = typeof options.tokenResolver === 'function';
  let token = hasInjectedResolver ? options.tokenResolver() : obtainValidPersistedUserTokenSync(loadAuthConfig);
  if (token) return token;

  const cfg = loadAuthConfig();
  if (!shouldAutoStartLocalAuth(cfg)) {
    exitWithHelp('未找到 user access_token（请完成 OAuth 闭环）');
  }

  const result = startLocalAuthFlow(cfg);
  if (result?.error) {
    exitWithHelp(`未找到 user access_token（本地 OAuth 回调服务启动失败：${result.error.message}）`);
  }

  token = hasInjectedResolver ? options.tokenResolver() : obtainValidPersistedUserTokenSync(loadAuthConfig);
  if (token) return token;

  const suffix = result?.status == null
    ? '本地 OAuth 流程异常退出'
    : `本地 OAuth 流程退出码 ${result.status}`;
  exitWithHelp(`未找到 user access_token（${suffix}，请完成授权闭环）`);
}

/** 根据配置生成浏览器登录授权页 URL；缺少 appId 或 oauthRedirectUri 时返回 null */
function buildAuthorizeUrlFromConfig() {
  const cfg = loadConfig();
  if (!cfg.appId || !cfg.oauthRedirectUri) return null;
  return buildOAuthAuthorizeUrl({
    appId: cfg.appId,
    redirectUri: cfg.oauthRedirectUri,
    accountsBase: cfg.accountsBase,
    scope: cfg.oauthScope || undefined,
    prompt: cfg.oauthPrompt || undefined,
  });
}

/** API 返回这些错误码时，在用户授权场景下附带 authorize_url */
const USER_AUTH_API_ERROR_CODES = new Set([99991661, 99991662, 99991663, 99991679, 1770032]);

/** 未开启 userAuthExtension 时，这些错误码常表示「需用户身份」或「应用身份无权」 */
const SUGGEST_USER_AUTH_EXTENSION_CODES = new Set([1770032, 99991663, 99991668, 99991679]);

/** 用户身份 token 可尝试「清票 + 重新授权 + 重试 API」的错误码（不含 IFLYTEK_USER_ACCESS_TOKEN 环境变量覆盖时） */
const USER_TOKEN_RECOVERABLE_API_CODES = new Set([99991679, 99991661, 99991662]);

function shouldOfferAuthorizeLink(apiCode, apiMsg) {
  if (apiCode != null && USER_AUTH_API_ERROR_CODES.has(Number(apiCode))) return true;
  const m = String(apiMsg || '').toLowerCase();
  return /access_token|user_access_token|token expired|invalid token|access token/.test(m);
}

/**
 * 在 stdout 输出面向用户的授权说明 + 完整 URL（便于 Agent 原样转达；勿与 JSON 混在同一行）
 * @param {string|null|undefined} url
 * @param {string} [headline]
 */
function printAuthorizeUrlForUser(url, headline) {
  const h = headline || '【i讯飞 用户授权】请在本机浏览器打开下面链接，登录并同意授权：';
  console.error('');
  console.error(h);
  console.error('');
  if (url) {
    console.error(url);
    if (!authVerbose()) {
      console.error('');
      console.error('（授权说明：设置环境变量 IFLYTEK_AUTH_VERBOSE=1 可查看详细步骤）');
    } else {
      console.error('');
      console.error('推荐闭环：先执行并保持运行');
      console.error('  node scripts/auth/oauth_local_callback.cjs');
      console.error('再在浏览器打开上面链接完成登录；回调 localhost 后脚本会自动换票，并把 token 写入');
      console.error('  ' + getUserTokenStoragePath());
      console.error('之后所有脚本会自动读该文件，无需再手动 set IFLYTEK_USER_ACCESS_TOKEN。');
      console.error('若刚修改 oauthScope 或换过技能目录仍失败：将自动清票后重试；多副本时请设 IFLYTEK_SKILL_ROOT。');
      console.error('');
      console.error('若不用本地回调，可手动从浏览器地址栏复制 code 后：');
      console.error('  CODE=\'<code>\' node scripts/auth/exchange_user_token.cjs');
    }
  } else {
    console.error('（当前无法生成链接）请在 config.json 填写 oauthRedirectUri，或设置 IFLYTEK_OAUTH_REDIRECT_URI，');
    console.error('值须与开放平台「重定向 URL」中的某一条完全一致。');
  }
  console.error('');
}

/**
 * 用户扩展已开但未登录：stdout 给人看的链接 + stderr JSON（供 Agent/自动化解析）
 * @param {string} [reason]
 */
function exitWithUserAuthHelp(reason) {
  const url = buildAuthorizeUrlFromConfig();
  printAuthorizeUrlForUser(url);
  const out = {
    error: 'user_access_token_required',
    reason: reason || '当前脚本需要 user access_token，但本地无有效 token（环境变量与 .user_access_token.json 均无 access_token）',
    authorize_url: url,
    hint: url
      ? '运行 node scripts/auth/oauth_local_callback.cjs 后打开 authorize_url；或手动 exchange_user_token。成功后 token 写入 .user_access_token.json 可自动复用'
      : '请在 config.json 配置 oauthRedirectUri（与开放平台「重定向 URL」完全一致），或设置 IFLYTEK_OAUTH_REDIRECT_URI，以便生成授权链接',
  };
  console.error(JSON.stringify(out, null, 2));
  process.exit(1);
}

function getCallOptionsForMode(options = {}) {
  const cfg = options.cfg || loadConfig();
  const authMode = options.authMode || resolveAuthMode({ env: options.env, cfg });
  const wrapUserToken = options.wrapUserToken || larkSdk.withUserAccessToken;

  if (authMode === 'tenant') return undefined;

  if (authMode === 'user') {
    const ensureUserToken = options.ensureUserToken || ensureUserAccessTokenSync;
    const token = ensureUserToken({ loadAuthConfig: () => cfg });
    return wrapUserToken(token);
  }

  if (!cfg.userAuthExtension) return undefined;
  const resolveExistingUserToken = options.resolveExistingUserToken || (() => obtainValidPersistedUserTokenSync(() => cfg));
  const token = resolveExistingUserToken();
  return token ? wrapUserToken(token) : undefined;
}

/**
 * 根据脚本级认证模式返回 SDK 第二参数。
 * tenant: 强制应用身份；user: 强制用户身份；auto: 有有效用户 token 时用用户身份，否则回退 tenant。
 * @param {{ env?: NodeJS.ProcessEnv, cfg?: object, ensureUserToken?: Function, resolveExistingUserToken?: Function, wrapUserToken?: Function, authMode?: string }} [options]
 * @returns {object|undefined}
 */
function getUserTokenCallOptions(options = {}) {
  return getCallOptionsForMode(options);
}

async function runWithAuthMode(run, options = {}) {
  const cfg = options.cfg || loadConfig();
  const authMode = options.authMode || resolveAuthMode({ env: options.env, cfg });
  const env = options.env || process.env;
  const clearUserToken = options.clearSavedUserToken || clearSavedUserTokenFile;

  if (authMode === 'tenant') {
    return run(undefined);
  }

  if (authMode === 'auto') {
    let currentOpt = getCallOptionsForMode({ ...options, cfg, authMode });
    try {
      return await run(currentOpt);
    } catch (err) {
      const code = Number(err?.response?.data?.code);
      const canRetry =
        !!currentOpt &&
        USER_TOKEN_RECOVERABLE_API_CODES.has(code) &&
        !env.IFLYTEK_USER_ACCESS_TOKEN;
      if (!canRetry) throw err;
      clearUserToken();
      authDebugLog('API 返回', code, '，auto 模式已清除本地用户令牌并回退为 tenant 重试一次');
      return run(getCallOptionsForMode({ ...options, cfg, authMode }));
    }
  }

  let lastErr;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const userOpt = getCallOptionsForMode({ ...options, cfg, authMode });
    try {
      return await run(userOpt);
    } catch (err) {
      lastErr = err;
      const code = Number(err?.response?.data?.code);
      const canRetry =
        attempt === 1 &&
        USER_TOKEN_RECOVERABLE_API_CODES.has(code) &&
        !env.IFLYTEK_USER_ACCESS_TOKEN;
      if (!canRetry) throw err;
      clearUserToken();
      authDebugLog('API 返回', code, '，已自动清除本地用户令牌并尝试重新授权');
      if (!(shouldAutoStartLocalAuth(cfg) && isLocalOAuthRedirect(cfg.oauthRedirectUri))) {
        throw err;
      }
    }
  }
  throw lastErr;
}

/**
 * 用户 / 应用身份 API 调用包装：由脚本级认证模式决定第二参数。
 * user 模式下自动处理 token 过期/权限不足（清票 → 本地 OAuth → 重试一次）。
 * @param {(userOpt: object|undefined) => Promise<any>} run
 */
async function runWithUserAuthRetry(run, options = {}) {
  return runWithAuthMode(run, options);
}

/**
 * 构造浏览器授权页 URL（用户同意后 redirect 携带 code）。参见开放平台文档：获取 user_access_token。
 * @param {{ appId: string, redirectUri: string, accountsBase?: string, scope?: string, state?: string, prompt?: string }} p
 */
function buildOAuthAuthorizeUrl(p) {
  const base = (p.accountsBase || defaultAccountsBase()).replace(/\/$/, '');
  const u = new URL(`${base}/open-apis/authen/v1/authorize`);
  u.searchParams.set('client_id', p.appId);
  u.searchParams.set('response_type', 'code');
  u.searchParams.set('redirect_uri', p.redirectUri);
  if (p.scope) u.searchParams.set('scope', p.scope);
  if (p.state) u.searchParams.set('state', p.state);
  if (p.prompt) u.searchParams.set('prompt', p.prompt);
  return u.toString();
}

/**
 * Get the current revision_id of a document.
 * @param {Client} client - Lark SDK client
 * @param {string} docId - Document token
 * @param {object} [requestOptions] - 如 getUserTokenCallOptions()
 * @returns {Promise<number>}
 */
async function getRevision(client, docId, requestOptions) {
  const res = await client.docx.document.get({ path: { document_id: docId } }, requestOptions);
  return res?.data?.document?.revision_id || 1;
}

/**
 * Sleep for the given number of milliseconds.
 * @param {number} [ms=200]
 * @returns {Promise<void>}
 */
function sleep(ms = 200) {
  return new Promise(r => setTimeout(r, ms));
}

/**
 * Read JSON input. Supports two modes:
 *   1. stdin (preferred) — pipe JSON directly, no temp files
 *   2. INPUT_JSON env var (legacy) — path to a JSON file on disk
 */
function readJsonInput() {
  const filePath = process.env.INPUT_JSON;
  if (filePath) {
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  }
  // stdin: fd 0 is readable when piped, not when interactive
  try {
    const raw = fs.readFileSync(0, 'utf-8');
    if (raw.trim()) return JSON.parse(raw);
  } catch {}
  console.error('ERROR: pipe JSON via stdin or set INPUT_JSON env var');
  process.exit(1);
}

/**
 * Write structured result to stdout as JSON envelope.
 * @param {object} data - 业务载荷
 * @param {string} [hint] - 行动指引（可选）
 */
function writeOutput(data, hint) {
  const envelope = { success: true, data };
  if (hint != null) envelope.hint = hint;
  console.log(JSON.stringify(envelope, null, 2));
}

/**
 * 常见错误码 → AI 可执行的排查指引
 */
const ERROR_HINTS = {
  99991672: { cause: '缺少 API scope', hint: '（需人工操作）去 open.xfchat.iflytek.com → 权限管理 → 添加对应 scope → 创建新版本并发布' },
  99991679: { cause: '用户身份下缺少接口所需权限（scope）', hint: '检查开放平台用户授权权限与 config.oauthScope 是否一致；脚本会自动作废旧 token，重新运行以完成授权' },
  99991668: { cause: '无文档权限', hint: '确认当前 auth mode 是否正确（tenant 模式无法访问用户个人文档）；如需应用访问，（需人工操作）由文档所有者授予权限' },
  1770032:  { cause: '禁止访问该文档或接口', hint: '若资源仅用户本人可见：改用 IFLYTEK_AUTH_MODE=user 运行脚本并完成 OAuth；或（需人工操作）由文档所有者为应用补齐资源权限' },
  99991663: { cause: '资源不存在或需要 user_access_token', hint: '确认资源 ID 是否正确；部分 API 需用户授权而非应用授权，尝试 IFLYTEK_AUTH_MODE=user' },
  99991661: { cause: 'access_token 无效或已过期', hint: '自动刷新已尝试失败；（需人工操作）运行 oauth_local_callback.cjs 后在浏览器中完成授权' },
  99991662: { cause: 'access_token 异常', hint: '（需人工操作）运行 oauth_local_callback.cjs 后在浏览器中完成授权' },
  99992402: { cause: '参数格式校验失败', hint: '检查传入的 token/ID 格式是否正确' },
  99992356: { cause: '资源不存在', hint: '检查 ID 是否正确、资源是否已被删除' },
  41050:    { cause: '通讯录可见范围不含目标用户', hint: '（需人工操作）去开放平台 → 权限管理 → 数据权限 → 扩大应用可见范围' },
  91402:    { cause: '多维表格/电子表格不存在', hint: '检查 APP_TOKEN/SPREADSHEET_TOKEN 是否正确' },
  91403:    { cause: '机器人未加入该群', hint: '（需人工操作）群主在 i讯飞客户端 → 群设置 → 添加机器人' },
  230001:   { cause: '参数校验失败', hint: '检查必填参数是否缺失、参数值格式是否正确' },
  1063001:  { cause: '权限接口参数无效', hint: '检查 DOC_TOKEN 是否正确；DOC_TYPE 需与实际资源类型匹配（docx/sheet/bitable）' },
  1061002:  { cause: '文件夹不存在', hint: '检查 FOLDER_TOKEN 是否正确' },
  131002:   { cause: 'wiki 参数无效', hint: '检查 SPACE_ID 格式；page_size 上限 50' },
  131005:   { cause: 'wiki 资源未找到', hint: '检查 node_token 是否正确，节点是否已移动或删除' },
  1254043:  { cause: 'bitable 字段类型不匹配', hint: '用 list_fields.cjs 查看字段类型，确认写入值格式（如日期用毫秒时间戳，人员用 [{"id":"ou_xxx"}]）' },
  1254007:  { cause: 'bitable 记录不存在', hint: '用 search_records.cjs 查询有效记录 ID' },
  1254014:  { cause: 'bitable 字段不存在', hint: '用 list_fields.cjs 确认字段名，字段名区分大小写且必须完全匹配' },
  1310214:  { cause: '电子表格不存在', hint: '检查 SPREADSHEET_TOKEN 是否正确' },
};

/**
 * 统一错误输出：提取错误码并附加排查指引
 * @param {Error} err - 捕获的异常
 */
function writeError(err) {
  const resp = err?.response?.data;
  const code = resp?.code;
  const msg = resp?.msg || err.message;

  // 构建 data：失败场景的结构化信息
  const data = {};
  const cfg = loadConfig();
  const authMode = resolveAuthMode({ cfg });
  const numCode = code != null ? Number(code) : NaN;

  data.auth_mode = authMode;

  // API 返回的扩展错误信息（如 field_violations）透传到 data，供 AI 精确诊断
  if (resp?.error) {
    if (resp.error.field_violations) data.field_violations = resp.error.field_violations;
    if (resp.error.log_id) data.log_id = resp.error.log_id;
  }

  // auth 相关错误：附带 authorize_url 供 AI 直接使用
  const hasUserTokenMaterial = !!process.env.IFLYTEK_USER_ACCESS_TOKEN || !!(readSavedUserTokenRecord()?.access_token);
  const userContext = authMode === 'user'
    || (authMode === 'auto' && cfg.userAuthExtension && hasUserTokenMaterial);
  if (userContext && shouldOfferAuthorizeLink(code, msg)) {
    const url = buildAuthorizeUrlFromConfig();
    if (url) data.authorize_url = url;
  }

  // tenant 模式调了需要用户身份的接口
  if (authMode === 'tenant' && Number.isFinite(numCode) && SUGGEST_USER_AUTH_EXTENSION_CODES.has(numCode)) {
    data.suggest_user_mode = true;
  }

  // 构建 hint
  const hintEntry = ERROR_HINTS[code];
  let hint;
  if (hintEntry) {
    hint = hintEntry.hint;
  } else if (code) {
    hint = '查看 SKILL.md 避坑指南，错误码: ' + code;
  }

  // 若有 authorize_url，在 hint 里提示
  if (data.authorize_url && hint) {
    hint += '；可用 data.authorize_url 引导用户完成授权';
  }
  if (data.suggest_user_mode) {
    hint = (hint ? hint + '；' : '') + '当前为 tenant 模式，尝试 IFLYTEK_AUTH_MODE=user 重新运行';
  }

  // auth 引导输出到 stderr（人工可见）
  if (data.authorize_url) {
    printAuthorizeUrlForUser(data.authorize_url, '【i讯飞 用户授权】access_token 可能无效或已过期，请重新打开下面链接授权：');
  }

  const envelope = { success: false, data, error: msg };
  if (code != null) envelope.code = code;
  if (hint) envelope.hint = hint;
  console.error(JSON.stringify(envelope, null, 2));
  process.exit(1);
}

/**
 * Generic paginated fetch. Follows page_token until all pages are collected.
 *
 * 分页大小优先级：env `PAGE_SIZE` > 调用方传入的 pageSize > 500。
 * env 覆盖供 Agent 在不改脚本的情况下临时调小（绕开服务端上限）或调大（极少用）。
 *
 * @param {(pageToken: string|undefined, pageSize: number) => Promise<object>} callFn
 *   Function that calls the API. Receives (pageToken, pageSize) and returns the raw API response.
 * @param {string} [itemsKey='items'] - Key in response.data that holds the array of results.
 * @param {number} [pageSize=500] - Default number of items per page (env 可覆盖).
 * @returns {Promise<Array>} All collected items across pages.
 */
async function paginateAll(callFn, itemsKey = 'items', pageSize = 500) {
  const envRaw = process.env.PAGE_SIZE;
  if (envRaw !== undefined && envRaw !== '') {
    const n = parseInt(envRaw, 10);
    if (Number.isFinite(n) && n > 0) pageSize = n;
  }
  const all = [];
  let pageToken;
  do {
    const res = await callFn(pageToken, pageSize);
    const items = res?.data?.[itemsKey] || [];
    all.push(...items);
    pageToken = res?.data?.has_more ? res?.data?.page_token : null;
    if (pageToken) await sleep(120);
  } while (pageToken);
  return all;
}

/**
 * 只读诊断：配置、技能根、用户 token 文件、scope 与过期态势。**不改文件、不调网络、不 OAuth**。
 * 供 `auth/check_status.cjs` 与 Agent 在批量操作前快速判断，减少盲目重试。
 * @returns {object}
 */
function collectAuthDiagnostics() {
  const blocking = [];
  const warnings = [];
  const cfg = loadConfig();
  const authMode = resolveAuthMode({ cfg });
  const configReadable = fs.existsSync(CONFIG_PATH);
  if (!configReadable) {
    blocking.push(`未找到配置文件: ${CONFIG_PATH}`);
  }
  const appOk = !!(cfg.appId && cfg.appSecret && cfg.domain);
  if (configReadable && !appOk) {
    blocking.push('config 缺少 appId / appSecret / domain');
  }

  const ext = !!cfg.userAuthExtension;
  const requireUserToken = authMode === 'user';
  const autoMayUseUserToken = authMode === 'auto' && ext;
  if (authMode === 'auto' && !ext) {
    warnings.push('当前 auth mode=auto，但 config.userAuthExtension=false；脚本将回退到 tenant');
  }
  const envTok = !!process.env.IFLYTEK_USER_ACCESS_TOKEN;
  let tokenPath = null;
  let rec = null;
  let scopeOk = true;
  let expiresAtMs = null;
  let accessExpired = false;
  let nearExpiry = false;

  if ((requireUserToken || autoMayUseUserToken) && !envTok) {
    tokenPath = getUserTokenStoragePath();
    rec = readSavedUserTokenRecord();
    if (!rec?.access_token) {
      if (requireUserToken) {
        blocking.push('当前 auth mode=user，但无有效 user access_token（无环境变量、落盘文件无 access_token）');
      } else {
        warnings.push('当前 auth mode=auto 且本地无有效 user access_token；脚本将回退到 tenant');
      }
    } else {
      const req = parseScopeList(cfg.oauthScope || '');
      if (req.length > 0 && !savedScopesSatisfyConfig(rec.scope, cfg.oauthScope)) {
        const msg = '落盘 token 的 scope 未覆盖 config.oauthScope（下次运行业务脚本时会自动清除并需重新授权）';
        if (requireUserToken) blocking.push(msg);
        else warnings.push(`${msg}；当前 auth mode=auto 时将回退到 tenant`);
        scopeOk = false;
      }
      const expSec = Number(rec.expires_in);
      const savedAt = rec.saved_at ? Date.parse(rec.saved_at) : NaN;
      if (Number.isFinite(expSec) && expSec > 0 && Number.isFinite(savedAt)) {
        expiresAtMs = savedAt + expSec * 1000;
        accessExpired = Date.now() >= expiresAtMs;
        nearExpiry = Date.now() >= expiresAtMs - REFRESH_BUFFER_SEC * 1000 && !accessExpired;
        if (accessExpired && !rec.refresh_token) {
          if (requireUserToken) blocking.push('access_token 已过期且落盘无 refresh_token，需重新 OAuth');
          else warnings.push('access_token 已过期且落盘无 refresh_token；当前 auth mode=auto 时将回退到 tenant');
        } else if (accessExpired && rec.refresh_token) {
          warnings.push('access_token 已过期；下次运行脚本时会自动用 refresh_token 刷新（子进程）');
        } else if (nearExpiry) {
          warnings.push('access_token 即将过期；下次运行脚本时可能触发自动刷新');
        }
      } else if (rec?.access_token && !rec.saved_at) {
        warnings.push('落盘 token 无 saved_at，无法判断过期时间');
      }
    }
  }

  const autoLocal = shouldAutoStartLocalAuth(cfg);
  const authUrl = buildAuthorizeUrlFromConfig();
  if (requireUserToken && !envTok && !rec?.access_token && !cfg.oauthRedirectUri) {
    blocking.push('当前 auth mode=user、尚无用户 token，但未配置 oauthRedirectUri，无法生成授权链接');
  }

  let userTokenReadyForApi;
  if (authMode === 'tenant') {
    userTokenReadyForApi = appOk;
  } else if (envTok) {
    userTokenReadyForApi = appOk;
  } else if (!rec?.access_token && authMode === 'auto') {
    userTokenReadyForApi = appOk;
  } else {
    userTokenReadyForApi =
      appOk &&
      !!rec?.access_token &&
      scopeOk &&
      !(accessExpired && !rec.refresh_token);
  }

  const ok = appOk && blocking.length === 0;
  const configImprovementSuggestion = buildUserVisibleResourceConfigSuggestion({
    authMode,
    userAuthExtension: ext,
  });

  return {
    ok,
    read_only: true,
    skill_root: SKILL_ROOT_DIR,
    config_path: CONFIG_PATH,
    config_readable: configReadable,
    app_credentials_ok: appOk,
    auth_mode_resolved: authMode,
    auth_mode_source: normalizeAuthMode(process.env.IFLYTEK_AUTH_MODE) ? 'env' : normalizeAuthMode(cfg.defaultAuthMode) ? 'config.defaultAuthMode' : 'default',
    user_auth_extension: ext,
    env_user_token_override: envTok,
    token_path: tokenPath,
    token_file_exists: !!(tokenPath && fs.existsSync(tokenPath)),
    token_scope_saved: rec?.scope != null ? String(rec.scope) : null,
    oauth_scope_config: cfg.oauthScope || '',
    scope_satisfies_config: !(requireUserToken || autoMayUseUserToken) || envTok ? null : !rec?.access_token ? null : scopeOk,
    local_oauth_will_auto_start: autoLocal,
    authorize_url: authUrl,
    user_token_ready_for_api: userTokenReadyForApi,
    blocking_issues: blocking,
    warnings,
    config_improvement_suggestion: configImprovementSuggestion,
    hint_for_agent: ok
      ? '配置与用户 token 态势正常，可调用业务脚本。'
      : '请先处理 blocking_issues；需用户授权时可运行 node scripts/auth/oauth_local_callback.cjs。',
  };
}

module.exports = {
  createClient,
  loadConfig,
  resolveAuthMode,
  resolveFolderToken,
  shouldSkipDefaultOwnerTransfer,
  envTriBool,
  defaultAccountsBase,
  getUserTokenStoragePath,
  readSavedUserTokenRecord,
  saveUserAccessTokenFile,
  resolveUserAccessToken,
  clearSavedUserTokenFile,
  runWithAuthMode,
  runWithUserAuthRetry,
  isLocalOAuthRedirect,
  shouldAutoStartLocalAuth,
  startLocalAuthFlowSync,
  ensureUserAccessTokenSync,
  getCallOptionsForMode,
  getUserTokenCallOptions,
  buildUserVisibleResourceConfigSuggestion,
  buildOAuthAuthorizeUrl,
  buildAuthorizeUrlFromConfig,
  printAuthorizeUrlForUser,
  exitWithUserAuthHelp,
  getRevision,
  sleep,
  readJsonInput,
  writeOutput,
  writeError,
  paginateAll,
  collectAuthDiagnostics,
};
