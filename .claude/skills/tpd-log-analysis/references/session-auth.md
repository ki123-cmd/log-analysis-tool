# ① 会话接管（SSO + Playwright）

## 浏览器事实
Playwright MCP 配置为 `--browser msedge`，复用本机安装的 Microsoft Edge（非 Playwright 自带 Chromium）。
- MCP 默认带持久化 profile，同一 MCP 会话内 Cookie 保留（一轮对话登录一次即可）。
- 该 profile 独立于用户日常 Edge profile，会话不互通。
- 持久化生命周期绑定 MCP 进程；MCP 重启后 profile 仍在，但 SSO 过期需重登。

## 决策
1. **持久化**：直接用 Playwright MCP 自带的持久化 profile，不自建 user-data-dir、不自己起浏览器。
2. **浏览器**：本机 Edge（msedge）。
3. **SSO 前提**：OAuth 登录动作不能代劳，由用户在浏览器手动完成。skill 只接管已登录会话。用户个人 SSO 身份 → 绕过 TPD MCP 的 projectIds 跨项目权限限制，可读全部问题。

## 操作步骤
1. `browser_navigate` 到目标问题详情页：
   `https://tpd.changyan.cn/ppm-web/devmanagement/onlineQuestion/Detail?id=<ID>&pageSize=15`
2. **会话探测**：导航后检查当前 URL。
   - 若跳转到 `sso.iflytek.com/...login`（未登录/会话过期）→ **优雅重登**（见下）。
   - 若正常停在 Detail 页 → 继续 ②。

## 优雅重登
检测到跳登录页时：
- **暂停**，提示用户：「TPD 会话已过期，请在浏览器完成登录后回复"继续"」。
- 不报错退出、不卡死、不尝试代填账号密码。
- 用户登录后回复 → 重新 `browser_navigate` 到目标页 → 再次探测 → 正常则继续。
