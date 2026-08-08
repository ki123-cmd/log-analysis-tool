/**
 * _callback_pages.cjs — oauth_local_callback.cjs 的 HTML 模板模块。
 *
 * 下划线前缀表示内部模块：不属于子技能脚本目录，不直接被 SKILL.md 引用，
 * 只被同目录的 oauth_local_callback.cjs 调用。拆出来的目的是让 OAuth
 * 状态机与页面渲染分开维护；输出字节级保持与拆分前一致。
 */

function htmlEscape(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function pageShell(title, bodyInner) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${htmlEscape(title)}</title>
  <style>
    :root { font-family: system-ui, "Segoe UI", Roboto, "PingFang SC", sans-serif; line-height: 1.5; color: #1a1a1a; }
    body { max-width: 42rem; margin: 2rem auto; padding: 0 1rem 2.5rem; background: linear-gradient(180deg, #f4f8ff 0%, #ffffff 42%); }
    body::before {
      content: ""; display: block; height: 3px; margin: -2rem -1rem 1.25rem;
      border-radius: 0 0 6px 6px;
      background: linear-gradient(90deg, #3b82f6, #60a5fa);
    }
    h1 { font-size: 1.35rem; margin-top: 0; letter-spacing: -0.02em; }
    h2 { font-size: 1.05rem; margin: 1.25rem 0 0.5rem; }
    p { margin: 0.55rem 0; }
    .card { background: #f6f8fa; border-radius: 12px; padding: 1rem 1.25rem; margin: 1rem 0; border: 1px solid #e1e4e8; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.04); }
    .hero-card { background: linear-gradient(180deg, #ffffff 0%, #f8fbff 100%); border-color: #cfe0ff; }
    .hero-card.standby-highlight { border-color: #93c5fd; box-shadow: 0 10px 28px rgba(59, 130, 246, 0.08); }
    .success-card { border-color: #bbf7d0; background: linear-gradient(180deg, #ffffff 0%, #f0fdf4 100%); box-shadow: 0 10px 28px rgba(22, 163, 74, 0.06); }
    .guide { background: #fffbeb; border: 1px solid #fcd34d; border-radius: 12px; padding: 1rem 1.25rem; margin: 1.25rem 0; }
    .guide ol.steps { margin: 0.5rem 0 0.75rem 1.1rem; padding: 0; }
    .guide li { margin: 0.35rem 0; }
    .kv { margin: 0.5rem 0 0; }
    .kv dt { font-weight: 600; margin-top: 0.5rem; color: #374151; }
    .kv dd { margin: 0.15rem 0 0; word-break: break-all; }
    code { font-size: 0.9em; background: #eef1f4; padding: 0.1em 0.35em; border-radius: 4px; }
    .status {
      display: flex; gap: 0.85rem; align-items: flex-start;
      border-radius: 12px; padding: 0.95rem 1rem; margin: 1rem 0 1.15rem;
      border: 1px solid #dbeafe; background: #eff6ff;
    }
    .status-success { border-color: #bbf7d0; background: #f0fdf4; }
    .status-waiting { border-color: #fde68a; background: #fffbeb; }
    .status-dot {
      width: 0.7rem; height: 0.7rem; border-radius: 999px; margin-top: 0.35rem;
      background: #2563eb; box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.12);
      flex: 0 0 auto;
    }
    .status-waiting .status-dot { background: #d97706; box-shadow: 0 0 0 4px rgba(217, 119, 6, 0.14); }
    .status-success .status-dot { background: #16a34a; box-shadow: 0 0 0 4px rgba(22, 163, 74, 0.12); }
    .status-title { font-weight: 700; margin-bottom: 0.15rem; }
    .status-message { color: #374151; }
    .actions { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 1rem 0 0; align-items: center; }
    button, .btn {
      cursor: pointer; border: none; border-radius: 6px; padding: 0.45rem 0.9rem;
      font-size: 0.95rem; text-decoration: none; display: inline-block;
    }
    .btn-primary { background: #2563eb; color: #fff; }
    .btn-primary:hover { background: #1d4ed8; }
    .btn-secondary { background: #e5e7eb; color: #111; }
    .btn-secondary:hover { background: #d1d5db; }
    .muted { color: #6b7280; font-size: 0.9rem; margin-top: 0.75rem; }
    .err { color: #b91c1c; }
  </style>
</head>
<body>
${bodyInner}
</body>
</html>`;
}

function sendHtmlPage(res, status, title, bodyInner) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(pageShell(title, bodyInner));
}

function buildStatusBanner(kind, title, message) {
  return `
<section class="status status-${kind}">
  <div class="status-dot" aria-hidden="true"></div>
  <div>
    <div class="status-title">${htmlEscape(title)}</div>
    <div class="status-message">${htmlEscape(message)}</div>
  </div>
</section>`;
}

function configGuideBlock(listenUrl, oauthRedirectUri, openBaseUrl) {
  return `
<section class="guide" id="config-guide">
  <h2>配置检查（与脚本一致即可）</h2>
  <ol class="steps">
    <li><strong>开放平台</strong>：打开 <a href="${htmlEscape(openBaseUrl)}" target="_blank" rel="noopener">开放平台</a> → 进入你的应用 → <strong>安全设置</strong> → <strong>重定向 URL</strong>，添加与下面「重定向地址」<strong>完全一致</strong>的一条（协议、主机、端口、路径、末尾斜杠均须一致）。</li>
    <li><strong>本机 config.json</strong>：<code>oauthRedirectUri</code> 与上一步、与本服务实际监听地址<strong>逐字相同</strong>。</li>
    <li><strong>端口被占用</strong>：另选一个未占用端口，同时修改 <code>oauthRedirectUri</code>、开放平台重定向 URL、必要时设置环境变量 <code>PORT=新端口</code> 后重新运行本脚本。</li>
  </ol>
  <dl class="kv">
    <dt>本服务实际监听（浏览器回调目标）</dt><dd><code>${htmlEscape(listenUrl)}</code></dd>
    <dt>配置中的 oauthRedirectUri</dt><dd><code>${htmlEscape(oauthRedirectUri || '（未配置）')}</code></dd>
  </dl>
</section>`;
}

function guideAndReturnToStandbyActions(listenUrl, oauthRedirectUri, openBaseUrl, extraButtonsHtml) {
  return `${configGuideBlock(listenUrl, oauthRedirectUri, openBaseUrl)}
<div class="actions">
  <button type="button" class="btn btn-primary" onclick="location.href='/'">返回服务说明页</button>
  ${extraButtonsHtml || ''}
</div>`;
}

function buildStandbyPageBody(listenUrl, oauthRedirectUri, openBaseUrl) {
  return `
<h1>准备开始本地授权</h1>
<p>浏览器完成登录并回跳到本机后，脚本会自动换票并结束运行。</p>
${buildStatusBanner('waiting', '状态：等待浏览器完成登录', '这不是卡住。完成登录后会自动继续处理，无需重复点击或刷新页面。')}
<div class="card hero-card standby-highlight">
  <p><strong>当前监听地址</strong></p>
  <p><code>${htmlEscape(listenUrl)}</code></p>
  <p class="muted">它必须与 <code>oauthRedirectUri</code> 和开放平台登记的重定向地址完全一致。</p>
</div>
${configGuideBlock(listenUrl, oauthRedirectUri, openBaseUrl)}
<div class="actions">
  <button type="button" class="btn btn-primary" onclick="document.getElementById('config-guide').scrollIntoView({behavior:'smooth'})">查看配置排查</button>
  <button type="button" class="btn btn-secondary" onclick="var g=document.getElementById('config-guide'); g.style.display=g.style.display==='none'?'block':'none';">收起 / 展开排查说明</button>
</div>
<p class="muted">如果授权页无法正常回跳，再展开下方排查说明。</p>`;
}

function buildSuccessPageBody({ listenUrl, oauthRedirectUri, openBaseUrl }) {
  return `
<h1>授权成功</h1>
<p>本地换票已经完成，浏览器窗口将在短暂提示后自动关闭。</p>
${buildStatusBanner('success', '状态：换票成功，正在关闭窗口', 'Token 已写入本机文件，终端脚本也会随后自动退出。')}
<div class="card hero-card success-card">
  <p><strong>现在可以直接回到终端或调用方界面继续后续操作。</strong></p>
  <p class="muted">如果当前窗口没有自动关闭，可手动关闭，不影响已经保存的 token。</p>
</div>
${configGuideBlock(listenUrl, oauthRedirectUri, openBaseUrl)}
<div class="actions">
  <button type="button" class="btn btn-primary" onclick="window.close()">立即关闭窗口</button>
  <button type="button" class="btn btn-secondary" onclick="var g=document.getElementById('config-guide'); g.style.display=g.style.display==='none'?'block':'none';">收起 / 展开配置说明</button>
</div>
<script>
setTimeout(() => window.close(), 600);
</script>`;
}

/**
 * 错误页主体：把 "授权被拒绝 / 缺少 code / 换票失败 / 异常" 四处结构收敛。
 *
 * headlineHtml 必须自带 <h1 class="err"> 标签；introHtml 紧随 headline 之后；
 * extraButtonsHtml 追加到返回按钮右侧；trailingHtml 追加到最底部。
 */
function buildErrorPageBody({
  headlineHtml,
  introHtml,
  listenUrl,
  oauthRedirectUri,
  openBaseUrl,
  extraButtonsHtml,
  trailingHtml,
}) {
  return `
${headlineHtml}
${introHtml || ''}
${guideAndReturnToStandbyActions(listenUrl, oauthRedirectUri, openBaseUrl, extraButtonsHtml)}${trailingHtml ? '\n' + trailingHtml : ''}`;
}

module.exports = {
  htmlEscape,
  pageShell,
  sendHtmlPage,
  buildStatusBanner,
  configGuideBlock,
  guideAndReturnToStandbyActions,
  buildStandbyPageBody,
  buildSuccessPageBody,
  buildErrorPageBody,
};
