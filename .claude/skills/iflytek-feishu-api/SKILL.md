---
name: iflytek-feishu-api
description: "操作 i讯飞平台的一切能力。当用户需要：创建/编辑/读取文档、操作多维表格、发送群消息、管理群组成员、查询通讯录、创建日历日程、发起或审批流程、管理知识库、上传下载文件、设置文档权限、用户 OAuth 获取 user_access_token、翻译文本、OCR 识别 —— 都应该使用本技能。覆盖 17 个模块 267 个 API。"
user-invocable: true
argument-hint: "[操作描述] 如: '创建文档' / '给群发消息' / '查询审批' / '列出日程'"
---

# i讯飞 API 技能包

> 目标平台：`xfchat.iflytek.com`
> 267 个脚本，17 个模块，通过子技能路由到具体操作

## 子技能索引

根据用户意图，用 **Read 工具**读取对应子技能文件，获取脚本清单和调用示例。

| 用户想要做什么 | 读取文件 | 脚本数 |
|--------------|---------|--------|
| 用户 OAuth、user_access_token、刷新令牌、环境检查 | `references/skills/auth.md` | 5 |
| 创建/编辑/读取文档、插入图片/文件/分栏 | `references/skills/docx.md` | 17 |
| 创建/查询多维表格、记录、字段、视图 | `references/skills/bitable.md` | 32 |
| 上传下载文件、管理文件夹、设置权限 | `references/skills/drive.md` | 28 |
| 管理知识库、空间、节点 | `references/skills/wiki.md` | 13 |
| 发消息、管理群、群成员 | `references/skills/im.md` | 31 |
| 查用户、部门、通讯录 | `references/skills/contact.md` | 28 |
| 创建日历、日程、会议 | `references/skills/calendar.md` | 23 |
| 发起审批、处理审批任务 | `references/skills/approval.md` | 25 |
| 创建任务、清单、子任务 | `references/skills/task.md` | 25 |
| 操作电子表格 | `references/skills/sheet.md` | 13 |
| 文档评论 | `references/skills/comment.md` | 8 |
| 画板操作 | `references/skills/board.md` | 5 |
| 消息卡片 | `references/skills/cardkit.md` | 5 |
| 机器人信息 | `references/skills/bot.md` | 1 |
| 翻译/OCR/语音识别 | `references/skills/ai.md` | 4 |
| 邮件组 | `references/skills/mail.md` | 4 |

## 初始化

**SDK 不在本仓库的 `package.json` 中声明依赖**，避免与「全局一套 SDK」重复锁定版本；`client.cjs` 会 **先 `require` 当前目录 `node_modules`，失败再用全局** `npm root -g`。

推荐全局安装（Agent/CI 装一次即可）：

```bash
npm install -g @larksuiteoapi/node-sdk
```

若无全局安装条件，可在技能目录 **仅安装到本地、且不写回 package.json**：

```bash
npm install @larksuiteoapi/node-sdk --no-save
```

## 配置

复制 `assets/config.example.json` 为技能根目录的 `config.json`，填入应用凭证。模板文件中每个字段都有 `_doc` 注释说明。

**多份技能目录时（常见：Cursor/Claude 的 `~/.claude/skills/...` 与本地仓库 `D:\...\iflytek-feishu-api` 各一份）**：`config.json`、`.user_access_token.json`、以及业务脚本自动 `spawn` 的 `oauth_local_callback.cjs` 都相对于**当前运行的脚本文件**所在仓库根目录解析。若 Agent 用 A 目录的 `node …/scripts/...` 跑脚本，你改的是 B 目录的 `config.json`，就会一直读旧配置、旧 token、旧回调逻辑。解决：① 始终 `cd` 到你维护的那份目录再执行；或 ② 设置环境变量 **`IFLYTEK_SKILL_ROOT`（或 `IFLYTEK_REPO_ROOT`）** 为该目录的绝对路径。

**用户 token（默认少打扰）**：`scripts/lib/client.cjs` 会在需要用户身份时自动处理本地落盘 token：与 `config.oauthScope` 比对 scope，不一致则清票并走重新授权；临期用 `refresh_token` 子进程静默刷新；部分读/写文档脚本在 **99991679 / 99991661 / 99991662** 时会自动清票并按当前 `IFLYTEK_AUTH_MODE` 处理。排障时设 **`IFLYTEK_AUTH_VERBOSE=1`** 可看详细日志。使用环境变量 **`IFLYTEK_USER_ACCESS_TOKEN`** 仅作为临时覆盖；覆盖时不会自动清票/重试（避免误删你手工注入的凭据）。

**默认目标文件夹（可选）**：在 `config.json` 配 **`defaultFolderToken`** 后，`create_document / create_spreadsheet / bitable create_app & copy_app / drive copy_file & move_file & get_folder_meta` 未显式传 `FOLDER_TOKEN` 时会自动回落到该值（优先级：环境变量 `FOLDER_TOKEN` > `config.defaultFolderToken` > 根目录）。从飞书云空间打开文件夹后 URL 中 `/folder/{token}` 取得。`list_files.cjs` 的"未传=列根目录"是功能性语义，不受此配置影响。

## 运行方式

代理绕过已内置到 `client.cjs`，无需手动设置 `NO_PROXY`。直接运行：

```bash
cd <skill-dir>/iflytek-feishu-api
# 无 JSON 输入的脚本
<环境变量> node scripts/<模块>/<脚本>.cjs
# 需要 JSON 输入的脚本（通过 stdin 传入，不产生临时文件）
<环境变量> node scripts/<模块>/<脚本>.cjs <<'EOF'
<JSON 内容>
EOF
```

示例：

```bash
# 创建文档
DOC_TITLE='周报' node scripts/docx/create_document.cjs

# 发消息到群
RECEIVE_ID='oc_xxx' RECEIVE_ID_TYPE='chat_id' MSG_TYPE='text' \
CONTENT='{"text":"Hello"}' node scripts/im/send_message.cjs

# 查询多维表格记录
APP_TOKEN='basXXX' TABLE_ID='tblXXX' node scripts/bitable/search_records.cjs

# 写入文档内容（JSON 通过 stdin 传入）
DOC_ID='doxrzXXX' node scripts/docx/write_document.cjs <<'EOF'
{ "blocks": [{ "type": "heading2", "text": "标题" }, { "type": "text", "text": "正文" }] }
EOF
```

## 大数据量 JSON 的输入/输出

heredoc stdin 和 stdout 管道在传输大 JSON 时可能被 shell 或工具层截断。遇到以下场景时，改用标准 shell 重定向做文件中转：

**输入端**：heredoc 截断时，先写文件再用 `<` 重定向：

```bash
# 方式 1：标准重定向（推荐）
node scripts/docx/write_document.cjs < /tmp/input.json

# 方式 2：INPUT_JSON 环境变量（兼容）
INPUT_JSON=/tmp/input.json node scripts/docx/write_document.cjs
```

**输出端**：stdout 被截断时，用 `>` 重定向到文件，再用 Read 工具读取：

```bash
DOC_ID='doxrzXXX' node scripts/docx/list_blocks.cjs > /tmp/blocks.json 2>/dev/null
# 通过 Read 工具读取 /tmp/blocks.json 获取完整数据
```

**降级策略**：默认 heredoc + stdout 管道；如果报错或 JSON 解析失败，降级为文件中转重试。

## 从链接提取 Token

| 链接格式 | 提取变量 |
|---------|---------|
| `https://yf2ljykclb.xfchat.iflytek.com/docx/{token}` | DOC_ID |
| `https://yf2ljykclb.xfchat.iflytek.com/sheets/{token}?sheet={sheetId}` | SPREADSHEET_TOKEN + SHEET_ID |
| `https://yf2ljykclb.xfchat.iflytek.com/base/{token}?table={tableId}` | APP_TOKEN + TABLE_ID |
| `https://yf2ljykclb.xfchat.iflytek.com/wiki/{token}` | WIKI_TOKEN |

## 约束（AI 必须遵守）

0. **禁止凭记忆调用脚本**：执行任何脚本前，**必须先用 Read 工具读取对应子技能文件**（如 `references/skills/docx.md`，路径相对于本技能根目录），从中获取准确的脚本文件名和环境变量名。绝不可猜测或编造脚本名/参数名。
1. **链接分享权限**：用 `tenant_readable` 或 `tenant_editable`，**禁止 `anyone_editable`**（私有实例不支持，返回 500）
2. **API 限流**：调用间隔 ≥200ms，脚本已内置
3. **写入文档优先用高级脚本**：`write_document.cjs`（批量写入）、`append_table_rows.cjs`（表格追加行），不要手动拼原子 API
4. **DOC_TYPE 参数**：权限相关脚本默认 `docx`，操作 sheet/bitable 时必须显式传 `DOC_TYPE='sheet'` 或 `DOC_TYPE='bitable'`
5. **Sheets RANGE 用 sheet_id**：`RANGE='CCKSYV!A1:E10'` 中的 `CCKSYV` 是 `query_sheets.cjs` 返回的 `sheet_id`，不是 sheet 标题名。**先查 sheet_id 再操作数据**
6. **@人必须用 post 格式**：纯文本消息写 `@张三` 不触发通知，必须用 `MSG_TYPE='post'` + `{"tag":"at","user_id":"ou_xxx"}`。`write_document.cjs` 支持 `{{mention:ou_xxx}}` 语法
7. **search_chats 只搜已加入的群**：机器人未加入的群返回空结果，需群主手动添加机器人
8. **私信前提**：给个人发消息需要用户先在 i讯飞中与机器人有过对话，否则报 `Bot has NO availability to this user`
9. **heredoc 传入 JSON**：禁止用 `node -e "..."` 内联传含 `\` 的文本（双重转义会吞字符），统一用 `<<'EOF'` heredoc
10. **用户身份调 API（脚本级模式）**：先读 `references/skills/auth.md`。默认认证模式是 **`tenant`**；当访问「仅用户可见」类资源时，显式用 **`IFLYTEK_AUTH_MODE=user`** 运行业务脚本；若你希望“有本地 token 就带上、没有就仍走应用身份”，可配 **`defaultAuthMode: "auto"`** 或临时设 **`IFLYTEK_AUTH_MODE=auto`**。`auto` 仍依赖 **`userAuthExtension: true`** 才会读取本地用户 token。配置 **`oauthRedirectUri`**（与开放平台重定向 URL **逐字一致**）后，当重定向为 **localhost / 127.0.0.1** 时，**必须先在本机运行并保持 `node scripts/auth/oauth_local_callback.cjs` 直至出现「本机回调服务已启动」**（控制台会打印**实际监听 URL**；浏览器访问根路径 **`/`** 可看配置说明与「我已知道」等快捷操作）。**端口以 `oauthRedirectUri` 为准**（可用环境变量 `PORT` 等覆盖），勿写死；若端口被占用，须同时改 **`config.json` 的 `oauthRedirectUri`、开放平台重定向 URL、监听端口** 三者一致。再打开授权页；仅给用户链接而本机无监听会导致回调无人处理。推荐用该脚本完成闭环：用户**在浏览器完成登录与同意**（OAuth 不能代劳）；回调后脚本**自动换票**并写入 **`.user_access_token.json`**，业务脚本在 **`IFLYTEK_AUTH_MODE=user`** 时会读取该文件（`IFLYTEK_USER_ACCESS_TOKEN` 仅作临时覆盖）。未找到 token 或 token 失效时，stdout / stderr 会打印授权说明与链接。`get_document.cjs`、`get_raw_content.cjs`、`write_document.cjs` 对用户 token 含失败自愈重试；**全部** `scripts/docx/*.cjs`、`scripts/bitable/*.cjs`、`scripts/sheet/*.cjs`、`scripts/drive/*.cjs`、`scripts/wiki/*.cjs` 与 `scripts/comment/*.cjs` 均已按 **`getCallOptionsForMode()`** 或 **`runWithAuthMode()`** 传入 SDK 第二参数。若本次先以 `tenant` 访问失败、随后改用 `user` 成功，Agent 在最终回复中**必须提醒用户默认配置仍是 `tenant`**；若用户后续会频繁访问用户可见资源，应建议在 `config.json` 中开启 **`userAuthExtension: true`**，并将 **`defaultAuthMode`** 设为 **`"auto"`（推荐）** 或 **`"user"`（仅当大多数脚本都应默认走用户身份时）**。单次任务仍优先用环境变量临时覆盖，除非用户明确要求，否则不要擅自修改默认配置。
11. **授权链接何时必须转达用户**：仅当 **用户仍无法继续**（脚本 **exit 非 0**、任务未完成、或 stdout 明确提示需授权且尚未闭环）时，若输出中出现 **`authorize_url`**、**`user_action`** 字段或「【i讯飞 用户授权】」类说明，Agent **必须**向用户展示**完整可点击 URL**（不得只写「去授权」而无链接），并**原样**转达 `user_action` 中的 `title` / `message` / `steps`（结构固定为 `{ title, message, steps: [string] }`，不省略、不改写）。若 **`oauthRedirectUri` 为本机地址**，须说明须先运行 `oauth_local_callback.cjs` 看到监听就绪后再打开链接（或由脚本自动打开浏览器）。**若本次流程中用户已在浏览器完成授权且业务脚本已成功**（例如已读出文档），**无需**在回复里重复粘贴授权链接——规则目的是「缺链接则用户无法自助授权」，不是「每次出现链接都要复述」。设计动机见 `references/architecture.md` 的"人工动作类 hint（user_action）"子节。
12. **业务脚本前必须先做认证预检**：执行任何**非 `scripts/auth/*` 的业务脚本**前，Agent **必须先**读 `references/skills/auth.md`，再运行 **`node scripts/auth/check_status.cjs`**（只读、输出 JSON，**不调 API**）。若 `blocking_issues` 非空，必须先停止后续业务脚本并向用户说明问题；若输出含 `authorize_url` 或明确授权指引，按本技能第 11 条完整转达。若只是 `warnings`，Agent 可继续，但要结合任务类型判断：访问明显属于**仅用户可见**的资源（如用户私有 docx/sheet/drive/wiki/bitable）时，应优先显式使用 **`IFLYTEK_AUTH_MODE=user`**，不要只依赖 `auto` 回退到 `tenant`。注意：`check_status.cjs` 仅用于认证态势预检，**不能替代真实 API 权限检查**。

## 已由脚本自动处理（AI 无需关心）

以下问题脚本已内部解决，列出仅供排查异常时参考：

- **revision_id**：DocX 写操作自动获取最新值
- **表格 9x9 限制**：`write_document.cjs` 自动用 `insert_table_row` 追加超出行
- **列宽计算**：不传 `column_width` 时按内容加权自动计算
- **容器块空子块**：callout/table_cell 创建后自带空子块，`write_document.cjs` 自动更新而非新建
- **多维表格默认空行**：`create_app.cjs` 自动清理 API 创建时附带的 10 条空记录
- **分页上限**：各模块 page_size 已按上限内置（IM/通讯录/审批/任务=100，wiki=50，comment=20 — i讯飞实例 ≥100 必报 1069302）。任意 list 类脚本可用 `PAGE_SIZE=N` env 全局覆盖；优先级最高，用于命中服务端上限或临时调小排查时绕开。
- **Sheets v2 写入**：`valueInputOption` 已内置 `USER_ENTERED`
- **权限+所有者**：`create_app.cjs` 和 `create_document.cjs` 自动设置链接分享权限和转移所有者
- **用户 token**：`client.cjs` 在落盘 token 场景下自动比对 `oauthScope`、临期刷新、部分 DocX 脚本在特定错误码下清票并重试一次（用户无需手动删 `.user_access_token.json` 即可完成常见修复）

## 错误排查

脚本报错时会输出结构化 JSON（含 `error`、`code`、`hint`），17 个高频错误码已内置排查指引。常见问题：

| 错误码 | 含义 | 解决 |
|-------|------|------|
| 99991672 | 缺少 API scope | 开放平台 → 权限管理 → 添加 scope → **创建新版本并发布** |
| 99991668 | 无文档权限 | 若资源本应给应用/机器人访问：用 `set_public_permission.cjs` 或 `add_member_permission.cjs` 授权；若是**仅用户本人可见**：改用 `IFLYTEK_AUTH_MODE=user` 并完成 `oauth_local_callback.cjs`；若后续会频繁访问这类资源，提醒用户在 `config.json` 中开启 `userAuthExtension: true`，并将 `defaultAuthMode` 设为 `"auto"`（推荐）或 `"user"` |
| 91402 | 表格不存在 | 检查 APP_TOKEN/SPREADSHEET_TOKEN 是否正确 |
| 41050 | 通讯录不可见 | 开放平台 → 数据权限 → 扩大可见范围 |
| 230001 | 参数校验失败 | 检查必填参数、字段名是否与 `list_fields` 返回一致 |

## 参考

| 文档 | 说明 |
|------|------|
| `references/api-inventory.md` | 全平台 API 清单与实现状态 |
| `references/architecture.md` | 技术架构与脚本开发规范（维护者参考） |
| `references/docx-block-types.md` | DocX 块类型参考 |
| `references/bitable-field-types.md` | Bitable 字段类型参考 |
