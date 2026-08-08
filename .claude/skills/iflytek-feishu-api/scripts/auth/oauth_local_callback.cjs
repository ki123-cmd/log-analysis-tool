/**
 * oauth_local_callback.cjs — 本地 HTTP 回调：收 code → 自动换 user_access_token，闭环
 *
 * 要求 config.json 的 oauthRedirectUri 与本监听地址一致，例如：
 *   "oauthRedirectUri": "http://localhost:任意未占用端口/callback"
 *
 * 用法：
 *   node scripts/auth/oauth_local_callback.cjs
 * 先在本机启动监听，再打印/自动打开授权链接；用户登录后跳回 localhost 由本进程收 code 并换票，写入 .user_access_token.json 后退出。切勿在未运行本脚本时单独打开授权链接。
 *
 * 可选环境变量（一般不必设，会从 oauthRedirectUri 解析）：
 *   PORT          — 覆盖端口（须与 oauthRedirectUri 中的端口一致，并同步开放平台重定向 URL）
 *   CALLBACK_PATH — 覆盖路径（须与 oauthRedirectUri 的路径一致）
 *   OAUTH_MODE    — oidc（默认）| v1
 *   BIND_HOST     — 默认 127.0.0.1
 *   OPEN_BROWSER  — 监听就绪后是否用系统默认浏览器打开授权页：默认开启；设 0/false/no 关闭
 */
const http = require('http');
const { exec } = require('child_process');
const { URL } = require('url');
const {
  createClient,
  loadConfig,
  buildAuthorizeUrlFromConfig,
  printAuthorizeUrlForUser,
  saveUserAccessTokenFile,
  writeOutput,
  writeError,
} = require('../lib/client.cjs');
const pages = require('./_callback_pages.cjs');
const {
  htmlEscape,
  sendHtmlPage,
  buildStandbyPageBody,
  buildSuccessPageBody,
  buildErrorPageBody,
} = pages;

function logApiError(raw) {
  console.error(
    JSON.stringify({ error: raw.msg || raw.message, code: raw.code, data: raw.data }, null, 2),
  );
}

function normalizePath(p) {
  if (!p || p === '/') return '/';
  const s = p.replace(/\/+$/, '');
  return s || '/';
}

function isLoopbackHost(hostname) {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]' || hostname === '::1';
}

function parseConfiguredCallback(cfg) {
  if (!cfg.oauthRedirectUri) return null;
  try {
    const u = new URL(cfg.oauthRedirectUri);
    return {
      protocol: u.protocol,
      hostname: u.hostname,
      port: u.port ? Number(u.port) : u.protocol === 'https:' ? 443 : 80,
      pathname: normalizePath(u.pathname || '/callback'),
      href: cfg.oauthRedirectUri,
    };
  } catch {
    return null;
  }
}

function fullCallbackUrl(bindHost, port, pathname) {
  const pathPart = pathname === '/' ? '' : pathname;
  return `http://${bindHost}:${port}${pathPart}`;
}

function openPlatformBaseUrl(cfg) {
  return (cfg.domain || 'https://open.xfchat.iflytek.com').replace(/\/$/, '');
}

function buildUserAction(title, message, steps) {
  return { title, message, steps };
}

function normalizeLoopbackHost(host) {
  const normalized = String(host || '').trim().toLowerCase();
  return normalized === '[::1]' ? '::1' : normalized;
}

function sameLoopbackHost(actualHost, expectedHost) {
  return normalizeLoopbackHost(actualHost) === normalizeLoopbackHost(expectedHost);
}

function writeStructuredError(output) {
  console.error(JSON.stringify(output, null, 2));
  process.exit(1);
}

function validateLocalCallbackConfig(cfg, env = process.env) {
  if (!cfg.oauthRedirectUri) {
    return {
      error: 'oauth_redirect_uri_required',
      user_action: buildUserAction(
        '请先配置 oauthRedirectUri',
        '本地回调脚本需要 config.json 中的 oauthRedirectUri，且它必须与开放平台里的重定向 URL 完全一致。',
        [
          '在 config.json 设置 oauthRedirectUri，例如 http://127.0.0.1:8765/callback。',
          '在开放平台应用的安全设置中，把同一地址加入“重定向 URL”。',
          '保存后重新运行 node scripts/auth/oauth_local_callback.cjs。',
        ],
      ),
    };
  }

  const parsed = parseConfiguredCallback(cfg);
  if (!parsed) {
    return {
      error: 'oauth_redirect_uri_invalid',
      oauth_redirect_uri: cfg.oauthRedirectUri,
      user_action: buildUserAction(
        'oauthRedirectUri 格式不正确',
        '当前配置里的 oauthRedirectUri 不是合法 URL，脚本无法启动本地回调服务。',
        [
          '把 oauthRedirectUri 改成完整 URL，例如 http://127.0.0.1:8765/callback。',
          '确保协议、端口和路径都填写完整。',
          '保存后重新运行本脚本。',
        ],
      ),
    };
  }

  if (parsed.protocol !== 'http:' || !isLoopbackHost(parsed.hostname)) {
    return {
      error: 'oauth_local_callback_requires_loopback_http_redirect',
      oauth_redirect_uri: parsed.href,
      user_action: buildUserAction(
        '请改用本机回调地址',
        'oauth_local_callback.cjs 只适用于 http://localhost 或 http://127.0.0.1 这类本机回调地址；当前配置不符合。',
        [
          '把 oauthRedirectUri 改成 http://127.0.0.1:未占用端口/callback 或 http://localhost:未占用端口/callback。',
          '在开放平台把同样的地址登记为重定向 URL。',
          '若你使用的是线上回调地址，请不要用本脚本，改用 authorize_url.cjs + exchange_user_token.cjs 的手动流程。',
        ],
      ),
    };
  }

  if (env.PORT && Number(env.PORT) !== parsed.port) {
    return {
      error: 'oauth_local_callback_config_mismatch',
      oauth_redirect_uri: parsed.href,
      expected_port: parsed.port,
      actual_port: Number(env.PORT),
      user_action: buildUserAction(
        '请先修正本地回调配置',
        '当前环境变量 PORT 与 oauthRedirectUri 中的端口不一致。若继续运行，浏览器回调地址和本地监听地址会分裂，用户授权后也无法正确回调。',
        [
          `把 PORT 改为 ${parsed.port}，或移除 PORT 环境变量。`,
          '如果你想改端口，请同时修改 config.json 里的 oauthRedirectUri。',
          '再把开放平台应用里的“重定向 URL”同步改成同一个地址后重试。',
        ],
      ),
    };
  }

  const expectedPath = parsed.pathname;
  const actualPath = normalizePath(env.CALLBACK_PATH || expectedPath);
  if (env.CALLBACK_PATH && actualPath !== expectedPath) {
    return {
      error: 'oauth_local_callback_config_mismatch',
      oauth_redirect_uri: parsed.href,
      expected_path: expectedPath,
      actual_path: actualPath,
      user_action: buildUserAction(
        '请先修正本地回调配置',
        '当前环境变量 CALLBACK_PATH 与 oauthRedirectUri 中的路径不一致。若继续运行，浏览器回调后脚本将收不到 code。',
        [
          `把 CALLBACK_PATH 改为 ${expectedPath}，或移除 CALLBACK_PATH 环境变量。`,
          '如果你想改路径，请同时修改 config.json 里的 oauthRedirectUri。',
          '再把开放平台应用里的“重定向 URL”同步改成同一个地址后重试。',
        ],
      ),
    };
  }

  const bindHost = normalizeLoopbackHost(env.BIND_HOST || parsed.hostname);
  if (env.BIND_HOST && !sameLoopbackHost(bindHost, parsed.hostname)) {
    return {
      error: 'oauth_local_callback_config_mismatch',
      oauth_redirect_uri: parsed.href,
      expected_host: parsed.hostname,
      actual_host: bindHost,
      user_action: buildUserAction(
        '请先修正本地回调配置',
        '当前环境变量 BIND_HOST 与 oauthRedirectUri 中的主机名不一致。若继续运行，本地监听地址与开放平台登记的回调地址会分裂。',
        [
          `把 BIND_HOST 改为 ${parsed.hostname}，或移除 BIND_HOST 环境变量。`,
          '如果你想改回调主机名，请同时修改 config.json 里的 oauthRedirectUri。',
          '再把开放平台应用里的“重定向 URL”同步改成同一个地址后重试。',
        ],
      ),
    };
  }

  return {
    parsed,
    bindHost,
    port: parsed.port,
    pathname: expectedPath,
  };
}

function shutdownServerGracefully(server, options = {}) {
  const exit = options.exit || process.exit;
  const setTimeoutFn = options.setTimeoutFn || setTimeout;
  const clearTimeoutFn = options.clearTimeoutFn || clearTimeout;
  const fallbackMs = options.fallbackMs || 1200;

  const fallbackTimer = setTimeoutFn(() => {
    if (typeof server.closeIdleConnections === 'function') server.closeIdleConnections();
    if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
    exit(0);
  }, fallbackMs);

  server.close(() => {
    clearTimeoutFn(fallbackTimer);
    exit(0);
  });
}

async function exchangeCode(code, redirectUri, mode) {
  const client = createClient();
  const data = {
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
  };
  let raw;
  if (mode === 'v1' || mode === 'legacy') {
    raw = await client.authen.accessToken.create({ data });
  } else {
    raw = await client.authen.oidcAccessToken.create({ data });
  }
  return raw;
}

function shouldOpenBrowser() {
  const v = process.env.OPEN_BROWSER;
  if (v === '0' || v === 'false' || v === 'no') return false;
  return true;
}

function tryOpenBrowser(url) {
  if (!url) return;
  const safe = url.replace(/"/g, '\\"');
  let cmd;
  if (process.platform === 'win32') {
    cmd = `start "" "${safe}"`;
  } else if (process.platform === 'darwin') {
    cmd = `open "${safe}"`;
  } else {
    cmd = `xdg-open "${safe}"`;
  }
  exec(cmd, (err) => {
    if (err) console.error('未能自动打开浏览器，请手动复制上方授权链接到浏览器地址栏。');
  });
}

async function main() {
  const cfg = loadConfig();
  if (!cfg.appId) {
    writeStructuredError({
      error: 'app_id_required',
      user_action: buildUserAction(
        '请先配置 appId',
        '脚本需要在 config.json 或环境变量中提供 appId，才能生成授权地址。',
        [
          '在 config.json 填写 appId，或设置环境变量 IFLYTEK_APP_ID。',
          '保存后重新运行本脚本。',
        ],
      ),
    });
  }

  const validation = validateLocalCallbackConfig(cfg);
  if (validation.error) {
    writeStructuredError(validation);
  }

  const { bindHost, port, pathname } = validation;
  const mode = (process.env.OAUTH_MODE || 'oidc').toLowerCase();
  const listenUrl = fullCallbackUrl(bindHost, port, pathname);
  const openBaseUrl = openPlatformBaseUrl(cfg);

  const server = http.createServer(async (req, res) => {
    let u;
    try {
      u = new URL(req.url || '/', `http://${bindHost}:${port}`);
    } catch {
      res.writeHead(400);
      res.end();
      return;
    }

    const reqPath = normalizePath(u.pathname);

    // 根路径：待机说明（便于用户核对端口与配置，非 OAuth 回调）
    if (req.method === 'GET' && (reqPath === '/' || reqPath === '/oauth-setup')) {
      const body = buildStandbyPageBody(listenUrl, cfg.oauthRedirectUri, openBaseUrl);
      sendHtmlPage(res, 200, 'OAuth 本地回调 — 待机', body);
      return;
    }

    if (reqPath !== normalizePath(pathname)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`not found — OAuth 回调路径应为 ${pathname}；也可访问 / 查看配置说明`);
      return;
    }

    const code = u.searchParams.get('code');
    const oauthErr = u.searchParams.get('error');
    const desc = u.searchParams.get('error_description') || '';

    if (oauthErr) {
      const body = buildErrorPageBody({
        headlineHtml: '<h1 class="err">授权未完成</h1>',
        introHtml: `<p><strong>${htmlEscape(oauthErr)}</strong></p>\n<p>${htmlEscape(desc)}</p>\n<p>可在开放平台调整权限后，重新运行脚本并再次授权。</p>`,
        listenUrl,
        oauthRedirectUri: cfg.oauthRedirectUri,
        openBaseUrl,
        extraButtonsHtml: '<button type="button" class="btn btn-secondary" onclick="window.close()">关闭窗口</button>',
        trailingHtml: '<p class="muted">若无法关闭，请直接关掉本标签页。</p>',
      });
      sendHtmlPage(res, 400, '授权被拒绝', body);
      console.error(JSON.stringify({ error: oauthErr, error_description: desc }, null, 2));
      return;
    }

    if (!code) {
      const body = buildErrorPageBody({
        headlineHtml: '<h1 class="err">缺少授权码</h1>',
        introHtml: '<p>回调 URL 中没有 <code>code</code>。请从授权成功后的跳转链接重试，或重新运行 <code>oauth_local_callback.cjs</code> 后再完成登录。</p>',
        listenUrl,
        oauthRedirectUri: cfg.oauthRedirectUri,
        openBaseUrl,
      });
      sendHtmlPage(res, 400, '缺少 code', body);
      return;
    }

    try {
      const raw = await exchangeCode(code, cfg.oauthRedirectUri, mode);
      if (raw.code !== 0) {
        logApiError(raw);
        const body = buildErrorPageBody({
          headlineHtml: '<h1 class="err">换票失败</h1>',
          introHtml: '<p>用 <code>code</code> 换取 <code>access_token</code> 失败，请查看运行本脚本的终端中的 JSON 错误。</p>',
          listenUrl,
          oauthRedirectUri: cfg.oauthRedirectUri,
          openBaseUrl,
        });
        sendHtmlPage(res, 500, '换票失败', body);
        return;
      }

      const savedPath = saveUserAccessTokenFile(raw.data);
      console.log('');
      console.log('--- 换票成功：token 已写入（勿泄露、勿提交 git）---');
      console.log(savedPath);
      writeOutput({
        ...raw.data,
        saved_to: savedPath,
        hint: '已自动落盘；后续用 IFLYTEK_AUTH_MODE=user 运行业务脚本即可。若使用 auto，则需允许 userAuthExtension 才会自动带上该 token。可选：仍可用环境变量 IFLYTEK_USER_ACCESS_TOKEN 覆盖。',
        user_action: buildUserAction(
          '授权成功',
          '用户令牌已经保存到本机，用户可以关闭浏览器页面并回到终端继续后续操作。',
          [
            '关闭当前浏览器页面。',
            '回到终端或调用方界面，继续运行需要用户身份的业务脚本。',
          ],
        ),
      });

      res.on('finish', () => {
        shutdownServerGracefully(server);
      });
      const body = buildSuccessPageBody({
        listenUrl,
        oauthRedirectUri: cfg.oauthRedirectUri,
        openBaseUrl,
      });
      sendHtmlPage(res, 200, '授权成功', body);
    } catch (e) {
      const resp = e?.response?.data;
      console.error(resp ? JSON.stringify(resp, null, 2) : e.message);
      if (!res.writableEnded) {
        const body = buildErrorPageBody({
          headlineHtml: '<h1 class="err">处理异常</h1>',
          introHtml: '<p>处理回调时出错，请查看终端输出。</p>',
          listenUrl,
          oauthRedirectUri: cfg.oauthRedirectUri,
          openBaseUrl,
        });
        sendHtmlPage(res, 500, '异常', body);
      }
    }
  });

  server.listen(port, bindHost, () => {
    const authUrl = buildAuthorizeUrlFromConfig();
    const standbyUrl = `http://${bindHost}:${port}/`;
    console.log('');
    console.log('════════════════════════════════════════════════════════════════════');
    console.log('  【重要】本机回调服务已启动，现在才会处理浏览器跳转到本机地址的请求。');
    console.log('  若你只看到 code 而从未运行过本脚本，说明之前授权链接打开得太早，请重新授权。');
    console.log('════════════════════════════════════════════════════════════════════');
    console.log(`  回调监听: ${listenUrl}`);
    console.log(`  配置核对页（可选）: ${standbyUrl}`);
    console.log(`  须与 oauthRedirectUri 完全一致: ${cfg.oauthRedirectUri}`);
    console.log('════════════════════════════════════════════════════════════════════');
    console.log('');
    printAuthorizeUrlForUser(authUrl, '【请在看到「本机回调服务已启动」之后再打开下面链接】');
    if (shouldOpenBrowser() && authUrl) {
      console.log('正在尝试用系统默认浏览器打开授权页…（若失败请手动复制链接）');
      console.log('');
      tryOpenBrowser(authUrl);
    }
  });

  server.on('error', (e) => {
    if (e.code === 'EADDRINUSE') {
      writeStructuredError({
        error: 'oauth_local_callback_port_in_use',
        listen_url: listenUrl,
        oauth_redirect_uri: cfg.oauthRedirectUri,
        user_action: buildUserAction(
          '本地回调端口已被占用',
          '脚本无法启动监听。用户授权后将无法回调到当前进程，需先处理端口冲突。',
          [
            '结束占用该端口的进程后重试。',
            '或把 oauthRedirectUri 改成新的未占用端口，并同步修改开放平台“重定向 URL”。',
            '若你通过环境变量设置了 PORT，也要同步改成与 oauthRedirectUri 一致的端口。',
          ],
        ),
      });
    } else {
      writeStructuredError({
        error: 'oauth_local_callback_listen_failed',
        message: e.message,
        listen_url: listenUrl,
        user_action: buildUserAction(
          '本地回调服务启动失败',
          '脚本未能在当前地址启动监听，请检查本机网络与回调配置。',
          [
            '检查端口是否可用。',
            '检查 BIND_HOST、PORT、CALLBACK_PATH 是否与 oauthRedirectUri 一致。',
            '修正后重新运行本脚本。',
          ],
        ),
      });
    }
  });
}

module.exports = {
  parseConfiguredCallback,
  validateLocalCallbackConfig,
  buildStandbyPageBody,
  buildSuccessPageBody,
  shutdownServerGracefully,
  main,
};

if (require.main === module) {
  main().catch((err) => writeError(err));
}
