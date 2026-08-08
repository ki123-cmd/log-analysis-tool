---
name: iflytek-feishu-api:auth
description: "用户 OAuth：本地回调闭环（落盘 .user_access_token.json）、授权 URL、手动换票、刷新、只读环境检查；业务脚本通过 IFLYTEK_AUTH_MODE=user/auto 使用用户 token。5 个脚本。"
---

# 用户授权（user_access_token）

对应开放平台文档：[获取 user_access_token](https://open.xfchat.iflytek.com/document/ukTMukTMukTM/uMTNz4yM1MjLzUzM) 及同系列 OAuth 说明。

## 落盘 `scope` 与 `config.oauthScope`

- **`oauthScope`**：写入授权 URL 的**请求范围**（你希望至少要到的权限）。
- **`.user_access_token.json` 里的 `scope`**：换票接口返回的**已授予全集**，经常比 `oauthScope` **多**出 `auth:user.id:read` 等平台默认附带项，**不是配置错误**，也**不要**为了「字符串一致」去改 token 文件。
- 技能内校验规则：**`oauthScope` 里声明的每一项，都必须出现在落盘 `scope` 中**；多出来的返回项忽略。

## 流程

1. 在开放平台为应用配置「重定向 URL」，并申请所需用户权限 scope。在 **`config.json` 填写 `oauthRedirectUri`**（与之一致），例如 **`http://localhost:3000/callback`**（须与开放平台登记**完全一致**，含 `http`/`https`、端口、路径）。

2. **推荐：本地回调一键闭环**（自动收 `code` 并换票）：

```bash
node scripts/auth/oauth_local_callback.cjs
```

脚本**先启动本机 HTTP 监听**，再打印授权链接（默认还会尝试用系统浏览器打开）。**用户必须在浏览器登录并同意**（OAuth 安全要求，无法自动化）→ 跳转回 `http://localhost:3000/callback?code=...` → 由**同一进程**收 `code`、**自动换票**并写入 **`.user_access_token.json`**，终端打印 JSON（含 `saved_to`），进程退出。若未运行本脚本就打开授权链接，浏览器会跳到无人监听的 localhost，**收不到 code**。开放平台「重定向 URL」须与 `oauthRedirectUri` **完全一致**。关闭自动开浏览器：`OPEN_BROWSER=0`。

3. **手动**（仅当重定向地址**不是**本机 localhost / 127.0.0.1 时，才可用 `authorize_url.cjs` 只打链接；回调须由你方可访问的 URL 处理）：

```bash
node scripts/auth/authorize_url.cjs
CODE='xxx' node scripts/auth/exchange_user_token.cjs
# 若 OIDC 失败可尝试：OAUTH_MODE='v1'
```

若 `oauthRedirectUri` 指向 **localhost**，**不要**单独跑 `authorize_url.cjs`（脚本会退出并提示）；应始终用第 2 步 `oauth_local_callback.cjs`。高级场景需只要 URL 时：`ALLOW_STANDALONE_LOCAL_AUTH_URL=1 node scripts/auth/authorize_url.cjs`（须自行保证先有监听或事后用手动 `CODE` 换票）。

4. 业务脚本默认使用 **`tenant`** 身份。需要用户身份时，显式加 **`IFLYTEK_AUTH_MODE=user`**；若希望“本地有 token 就带上、没有就继续走应用身份”，可在 **`config.json`** 中设 **`"defaultAuthMode": "auto"`**，或临时使用 **`IFLYTEK_AUTH_MODE=auto`**。注意：**`auto` 仍需 `userAuthExtension: true`** 才会读取本地 token。完成第 2 步后通常**无需**再设 `IFLYTEK_USER_ACCESS_TOKEN`；若需临时覆盖可设置环境变量（优先级高于文件）。若目标是“读仅本人可见文档/电子表格/云盘文件”，推荐顺序是：**先读本页完成 OAuth，再进入对应子技能文件选择具体脚本**。

```bash
IFLYTEK_AUTH_MODE='user' DOC_ID='doxxxx' node scripts/docx/get_document.cjs
IFLYTEK_AUTH_MODE='user' SPREADSHEET_TOKEN='shtxxxx' node scripts/sheet/get_spreadsheet.cjs
```

5. 过期后刷新（**可不传** `REFRESH_TOKEN`，默认从 `.user_access_token.json` 读）：

```bash
node scripts/auth/refresh_user_token.cjs
```

## 配置

| 字段 / 环境变量 | 说明 |
|----------------|------|
| `accountsBase` / `IFLYTEK_ACCOUNTS_BASE` | 授权页域名；默认可由 `domain` 将 `open.` 换为 `accounts.` |
| `userAuthExtension` / `IFLYTEK_USER_AUTH_EXTENSION` | 用户 token 读取开关；供 `IFLYTEK_AUTH_MODE=auto` 或 `defaultAuthMode=auto` 使用。`false` 时 `auto` 会回退为 `tenant` |
| `defaultAuthMode` | 可选；默认脚本级认证模式，支持 `tenant` / `user` / `auto`，缺省为 `tenant` |
| `IFLYTEK_AUTH_MODE` | 可选；本次脚本调用的认证模式。`tenant`=应用身份，`user`=强制用户身份，`auto`=有 token 则用户身份，否则回退 `tenant` |
| `oauthRedirectUri` / `IFLYTEK_OAUTH_REDIRECT_URI` | OAuth 回调地址；用于生成 **`authorize_url`**（扩展开启且缺 token / token 失效时由脚本或 `writeError` 输出） |
| `oauthScope` / `oauthPrompt` | 可选，授权页参数；模板默认已覆盖 `docx:document sheets:spreadsheet bitable:app drive:drive wiki:wiki`。若要访问电子表格，请至少保留 `sheets:spreadsheet`；若要访问知识库，请保留 `wiki:wiki` |
| `IFLYTEK_USER_ACCESS_TOKEN` | 可选；临时覆盖用户 token。优先于 `.user_access_token.json`，但也会跳过自动清票/重试 |
| `userAccessTokenFile` / `IFLYTEK_USER_TOKEN_FILE` | token 落盘路径（默认 `.user_access_token.json`，已加入 `.gitignore`） |
| `IFLYTEK_SKILL_ROOT` / `IFLYTEK_REPO_ROOT` | 可选；**技能根目录**绝对路径（该目录下应有 `config.json` 与 `scripts/`）。本机存在多份技能副本时必设，指向你正在维护的那份，否则 `config.json`、`token`、自动拉起的 `oauth_local_callback.cjs` 会落在**另一份目录**，改配置也不生效 |
| `IFLYTEK_AUTO_USER_AUTH` | 可选；**默认 `1`（开启）**。当 `IFLYTEK_AUTH_MODE=user` 且本地无 token、`oauthRedirectUri` 指向 `localhost` / `127.0.0.1` 时，业务脚本会**自动**以 `spawnSync` 拉起 `oauth_local_callback.cjs` 完成一次本地 OAuth 闭环后再继续原 API 调用。设为 `0`/`false`/`no` 可关闭此自动行为，改为输出 `user_action` + 授权 URL 后 exit，由 AI/用户显式运行回调脚本。**非 loopback 的 `oauthRedirectUri` 不触发自动拉起**，无需关心此开关 |
| `IFLYTEK_AUTH_VERBOSE` | 可选；`1`/`true` 时打印授权维护细节（默认安静：`client.cjs` 会自动比对 `oauthScope` 与已存 token、临期刷新、部分 API 错误时清票并重试一次） |

## 脚本清单

| 脚本 | 说明 |
|------|------|
| `auth/oauth_local_callback.cjs` | 先监听本地回调（**端口与路径来自 `oauthRedirectUri`**，可用 `PORT`/`CALLBACK_PATH` 覆盖，勿写死端口）；浏览器访问 **`http://监听主机:端口/`** 可看配置说明与「我已知道」类按钮；回调成功/失败页含开放平台与 `config.json` 引导 |
| `auth/authorize_url.cjs` | 仅输出浏览器授权 URL（+ JSON）；**重定向为本机时默认拒绝**，避免无监听就点链接 |
| `auth/exchange_user_token.cjs` | 手动：`CODE` → `access_token` / `refresh_token` |
| `auth/refresh_user_token.cjs` | `REFRESH_TOKEN` → 新 `access_token` |
| `auth/check_status.cjs` | **只读**：输出 JSON（`ok`、技能根、`blocking_issues`、`warnings`、`authorize_url` 等）；不调 API、不改 token；**Agent 批量调业务脚本前可先跑**；`QUIET_HUMAN=1` 时 stderr 一行摘要 |

## 开发说明

在 `client.cjs` 中已导出 `resolveAuthMode()`、`getCallOptionsForMode()`、`runWithAuthMode()`、`buildOAuthAuthorizeUrl()`、`buildAuthorizeUrlFromConfig()`、`printAuthorizeUrlForUser()`、`exitWithUserAuthHelp()`、`defaultAccountsBase()`。当脚本以 **`IFLYTEK_AUTH_MODE=user`** 运行且未设 token 时，会输出结构化 JSON（含 `authorize_url`，必要时含 `user_action`）；终端也会打印可供人直接操作的授权链接与步骤。token 失效且 `writeError` 判定需重新授权时同样会附带这些信息。Agent 须把授权 URL 或 `user_action` 中需要用户执行的动作原样转达给用户（见 SKILL 约束 11）。

**默认 `tenant` 模式下的权限类错误**：若接口返回 **1770032 / 99991663 / 99991668 / 99991679** 等，`writeError` 会在 stderr JSON 中附加 **`enable_user_auth_extension`**，明确提示“当前仍以应用身份调用”，并给出切换到 **`IFLYTEK_AUTH_MODE=user`**、补 `oauthRedirectUri`、完成本地 OAuth 的分步说明。

**业务脚本首次缺 token 的自动行为**：是否自动拉起本地回调由 **`IFLYTEK_AUTO_USER_AUTH`**（默认 `1`）与 `oauthRedirectUri` 是否为 `localhost` / `127.0.0.1` 共同决定——两者任一不满足都会回落为 `exitWithUserAuthHelp` 路径（stderr JSON 含 `user_action` + stdout 人读链接），由 AI/用户显式运行 `oauth_local_callback.cjs`。设计动机见 `references/architecture.md` 的"设计本质原则"章节。
