# ① 会话接管

1. 检查当前会话是否提供 Playwright MCP 的 `browser_*` 工具。
2. 工具不可用时停止，说明需要 Playwright MCP，并询问是否协助配置。未经同意，不创建或修改 `${CLAUDE_PROJECT_DIR}/.mcp.json`。
3. 只使用 MCP 管理的 Microsoft Edge 页面，不创建其他 Playwright 浏览器。用 `browser_tabs`（action: list）列出所有已打开标签；若存在多个标签，不得假设"当前标签"就是本次任务要用的标签——历史会话可能残留其他工单或域名的页面。选定（或用 `browser_tabs new` 新建）一个专用标签作为本次任务的工作标签，并记住其 index；后续所有 `browser_navigate`/`browser_evaluate` 调用前，如怀疑当前标签可能已被切换（例如新开过标签、弹窗、用户手动操作），先用 `browser_tabs`（action: select, index: <该标签>）重新选中该标签，再执行操作。
4. 此步只验证登录态与域名，不代表已到达本次工单页面：显式 `browser_navigate` 到工作标签当前 URL 或 `references/environment.md` 的入口（不要仅凭标签已停在该域名就跳过导航——Playwright 的 `--init-script` 只在页面发生导航时才会注入，MCP 接管已运行的 Edge 进程时可能残留从未导航过的标签，例如 `about:blank`）：
   - 导航后位于 `tpd.changyan.cn` 或 `baize.changyan.com` 域名：继续，登录态视为有效。
   - 跳到 SSO：暂停，等待用户手动登录后重新检查。
   - 位于其他域名：停止并报告异常跳转。
   具体工单详情页的导航在 `references/clue-extraction.md` 的"TPD 提取"步骤中用解析出的 ID 显式完成，不依赖此处停留的页面。
5. 导航完成后（而非导航前），用 `browser_evaluate` 执行以下短函数，确认预注入运行时可用：

   ```javascript
   () => ({
     installed: typeof globalThis.__tpdLogSkill?.extractTpd === "function",
     version: globalThis.__tpdLogSkill?.version ?? null
   })
   ```

   `installed: false` 时停止，提示用户确认 `.mcp.json` 的 `--init-script` 配置并重启 MCP/Claude Code；后续只调用预注入的 `globalThis.__tpdLogSkill` API。
6. 进入 TPD 和白泽时分别检查登录状态；每次切换域名后需重新走一次第 4-5 步（导航 + 运行时检测），因为运行时状态与登录缓存均与当前页面绑定。

登录、验证码和多因素认证全部由用户完成。不得填写或输出凭证。页面重载后运行时会自动重新注入，但登录态与白泽查询缓存仍需重新检查。
