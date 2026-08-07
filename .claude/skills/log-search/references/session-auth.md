# 会话接管

本 skill 使用独立的 Playwright MCP server —— `mcp__playwright-isolated__*`。这个 server 每次启动都是全新的、内存态的浏览器上下文（`--isolated`，不落盘、不带任何预置登录态文件）。白泽和 eduaiplat 两个平台共用同一个隔离浏览器上下文，可以同时维护多个标签页——各自导航、各自登录态，互不冲突。

1. 检查当前会话是否提供 `mcp__playwright-isolated__browser_*` 工具。工具不可用时停止，说明需要这个 MCP server 配置好（`.mcp.json` 里的 `playwright-isolated` 条目），并询问是否协助配置；未经同意不创建或修改 `.mcp.json`。
2. 用 `browser_tabs`（action: list）列出已打开标签。isolated 会话通常是干净的（只有关于本次任务的标签），但仍按惯例检查一下，不要假设。
3. 按本次要查询的平台（可能是白泽、eduaiplat，或两个都要），分别走下面对应的小节完成导航和落地检查。
4. 后续每次查询前，用 `browser_tabs`（action: select）切到目标平台对应的标签页——`browser_evaluate` 只会对"当前选中的标签页"生效，两个平台的查询不是并发执行，是顺序切标签、顺序查询。

## 白泽（baize.changyan.com）

这台机器上访问 `baize.changyan.com` / `tpd.changyan.cn` 会被静默自动认证（很可能是内网/VPN 环境下的集成认证，不是靠 Cookie 持久化）——实测过：完全空白的 isolated profile，不带任何登录态快照或凭证，直接导航就是已登录状态，查询也能正常返回数据。因此本 skill 不需要、也不保存任何账号密码或登录态快照文件。

1. `browser_navigate` 到 `https://baize.changyan.com/shareDashboard/d84da9ecd5d04d7cb1406c1ac79a4105?type=NONE`（需要一次真实导航，才能让页面发出白泽自己的 `/api/v1/shares/execute` 请求，供后续查询函数从 `performance` 条目里取 `executeToken`）。
2. 导航后检查落地页面：
   - 域名为 `baize.changyan.com` 且不是登录/SSO 页面：继续。
   - 跳到登录页或 SSO：说明这台机器的静默认证这次没生效（网络/VPN 异常，或环境变了）。暂停，报告给用户，不代填任何登录表单、不猜测账号密码。
   - 落在其他域名：停止并报告异常跳转。

## eduaiplat 大模型应用开发平台（admin-assistant.eduaiplat.com）

这个平台的日志查询表单是通过 iframe 嵌进来的：外层页面域名是 `admin-assistant.eduaiplat.com`，真正发请求、存登录态 token 的是 iframe 自己的域名 `admin.eduaiplat.com`——两者是跨域关系。

1. `browser_navigate` 到日志查询深链（直达日志查询页，跳过手动点"大模型应用开发平台"菜单，已在之前会话验证过）：

   ```
   https://admin-assistant.eduaiplat.com/baseline/udpcontainer/#/in-iframe-layouts?platformId=1991429905241354242&originUrl=https%3A%2F%2Fadmin.eduaiplat.com%2Fllm-admin%2F&routePermission=log-query&extral=%257B%2522query%2522%253A%257B%257D%257D
   ```

   如果这条深链跳转失败或页面结构变了（比如跳到了登录页、控制台首页而不是日志查询页），改走手动路径兜底：先导航到 `https://admin-assistant.eduaiplat.com/baseline/udpcontainer/#/control-board`，进入"大模型应用开发平台"模块，再进入日志查询子页面。

2. 导航后检查落地页面：
   - 外层页面域名是 `admin-assistant.eduaiplat.com` 且不是登录页：继续。
   - 页面里应该能找到一个 iframe，iframe 内域名是 `admin.eduaiplat.com`。
   - 定位 iframe **内部**的一个元素（比如 traceId 输入框），拿到它的 element ref——这个 ref 只是用来让后续 `browser_evaluate` 在 iframe 自己的执行上下文里跑（Playwright 会自动识别 `target` 元素所属的 frame），不需要真的点击或输入内容到这个元素里。传给外层页面的元素会让查询函数返回 `wrong_origin`。
   - 跳到登录页/SSO 或落在其他域名：处理方式同白泽——暂停报告给用户，不代填凭证。

3. 登录态：token 存于 iframe 自己的 `localStorage`（key 通常是 `token`），有效期约 2 小时；过期或未登录时，查询函数会返回 `auth_required`。这种情况下由用户在浏览器里手动重新登录，skill 不代填、不生成任何凭证。
4. 页面偶尔会在导航/刷新后跳回 `#/control-board`（会话被重置），出现时重新走一次上面的导航步骤，重新定位 iframe 内的元素 ref（旧 ref 可能已失效）。

登录、验证码、多因素认证均由用户在浏览器里手动完成，skill 本身不持有、不生成、不代填任何凭证。
