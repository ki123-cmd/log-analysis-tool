# 会话接管

本 skill 使用 Playwright MCP server —— `mcp__playwright__*`。浏览器会话会保留登录态（Cookie、LocalStorage），第一次需要手动登录，后续查询可复用登录态。白泽和AI运营管理平台两个平台共用同一个浏览器上下文，可以同时维护多个标签页——各自导航、各自登录态，互不冲突。

**白泽默认不再需要这一节**——白泽主路径是直连接口（`retrievers/baize-retriever.md`），不经过浏览器。以下内容只在两种情况下用得上：① 白泽直连接口返回 `auth_required`/反复 `query_error`，需要走浏览器兜底路径核实问题；② 查询 AI运营管理平台。

1. 检查当前会话是否提供 `mcp__playwright__browser_*` 工具。工具不可用时停止，说明需要这个 MCP server 配置好（`.mcp.json` 里的 `playwright` 条目），并询问是否协助配置；未经同意不创建或修改 `.mcp.json`。
2. 用 `browser_tabs`（action: list）列出已打开标签。
3. 按本次要查询的平台（AI运营管理平台，或白泽兜底路径），分别走下面对应的小节完成导航和落地检查。
4. 如果两个平台都要走浏览器（少见——通常只有 AI运营管理平台需要），后续每次查询前用 `browser_tabs`（action: select）切到目标平台对应的标签页——`browser_evaluate` 只会对"当前选中的标签页"生效，两个平台的查询不是并发执行，是顺序切标签、顺序查询。

## 白泽（baize.changyan.com）—— 仅浏览器兜底路径使用

之前这里写的是"这台机器访问 baize.changyan.com 会被静默自动认证（内网/VPN 集成认证）"——**这个结论是错的，已经用直连接口测试纠正**：实测发现这个 shareDashboard（`d84da9ecd5d04d7cb1406c1ac79a4105`）的 `authenticationMode` 是 `"NONE"`，本身就是一个公开免登录分享链接，跟这台机器有没有登录态、在不在 VPN 里毫无关系——用完全不带 Cookie 的纯 HTTP 请求（Node `fetch`）直接调 `/api/v1/shares/{id}/viz` 一样能拿到 `executeToken` 并查到数据。之前"感觉像静默认证"只是因为一直用的就是这个免登录分享 URL。

所以：**日常查询不需要这一节**，直接用 `retrievers/baize-retriever.md` 的直连脚本。只有直连接口报 `auth_required`（怀疑分享链接被收回/重新配置）时，才用下面的步骤打开浏览器核实：

1. `browser_navigate` 到 `https://baize.changyan.com/shareDashboard/d84da9ecd5d04d7cb1406c1ac79a4105?type=NONE`（需要一次真实导航，才能让页面发出白泽自己的 `/api/v1/shares/execute` 请求，供后续查询函数从 `performance` 条目里取 `executeToken`）。
2. 导航后检查落地页面：
   - 域名为 `baize.changyan.com` 且不是登录/SSO 页面：继续——如果浏览器方式能查到数据而直连接口报 `auth_required`，说明是分享链接的 `authenticationMode` 被改成需要登录了，需要更新 `browser-evaluate.cjs` 里的 `BAIZE_SHARE_ID`/直连逻辑，不是简单重试能解决的。
   - 跳到登录页或 SSO：说明这个分享链接本身已经失效（不是"静默认证没生效"，而是分享被收回了）。暂停，报告给用户，不代填任何登录表单、不猜测账号密码。
   - 落在其他域名：停止并报告异常跳转。

## AI运营管理平台（admin-assistant.eduaiplat.com）

这个平台的日志查询表单是通过 iframe 嵌进来的：外层页面域名是 `admin-assistant.eduaiplat.com`，真正发请求、存登录态 token 的是 iframe 自己的域名 `admin.eduaiplat.com`——两者是跨域关系。

1. `browser_navigate` 到日志查询深链（直达日志查询页，跳过手动点"AI运营管理平台"菜单，已在之前会话验证过）：

   ```
   https://admin-assistant.eduaiplat.com/baseline/udpcontainer/#/in-iframe-layouts?platformId=1991429905241354242&originUrl=https%3A%2F%2Fadmin.eduaiplat.com%2Fllm-admin%2F&routePermission=log-query&extral=%257B%2522query%2522%253A%257B%257D%257D
   ```

   如果这条深链跳转失败或页面结构变了（比如跳到了登录页、控制台首页而不是日志查询页），改走手动路径兜底：先导航到 `https://admin-assistant.eduaiplat.com/baseline/udpcontainer/#/control-board`，进入"AI运营管理平台"模块，再进入日志查询子页面。

2. 导航后检查落地页面：
   - 外层页面域名是 `admin-assistant.eduaiplat.com` 且不是登录页：继续。
   - 页面里应该能找到一个 iframe，iframe 内域名是 `admin.eduaiplat.com`。
   - 定位 iframe **内部**的一个元素（比如 traceId 输入框），拿到它的 element ref——这个 ref 只是用来让后续 `browser_evaluate` 在 iframe 自己的执行上下文里跑（Playwright 会自动识别 `target` 元素所属的 frame），不需要真的点击或输入内容到这个元素里。传给外层页面的元素会让查询函数返回 `wrong_origin`。
   - 跳到登录页/SSO 或落在其他域名：处理方式同白泽——暂停报告给用户，不代填凭证。

3. 登录态：token 存于 iframe 自己的 `localStorage`（key 通常是 `token`），有效期约 2 小时；过期或未登录时，查询函数会返回 `auth_required`。这种情况下由用户在浏览器里手动重新登录，skill 不代填、不生成任何凭证。
4. 页面偶尔会在导航/刷新后跳回 `#/control-board`（会话被重置），出现时重新走一次上面的导航步骤，重新定位 iframe 内的元素 ref（旧 ref 可能已失效）。

登录、验证码、多因素认证均由用户在浏览器里手动完成，skill 本身不持有、不生成、不代填任何凭证。
