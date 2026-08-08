# 技术架构设计

> 本文档面向技能维护者，描述脚本开发规范和技术约束。

## 目录结构

```
iflytek-feishu-api/
├── SKILL.md                       # 技能定义（面向 AI Agent）
├── scripts/                       # 脚本文件
│   ├── lib/client.cjs             # 共享模块
│   ├── docx/        (15)         # 文档
│   ├── bitable/     (32)         # 多维表格
│   ├── drive/       (26)         # 云空间 + 权限
│   ├── wiki/        (13)         # 知识库
│   ├── im/          (31)         # 消息 + 群组
│   ├── contact/     (28)         # 通讯录
│   ├── calendar/    (23)         # 日历
│   ├── approval/    (25)         # 审批
│   ├── task/        (25)         # 任务
│   ├── sheet/       (13)         # 电子表格
│   ├── comment/     (8)          # 文档评论
│   ├── board/       (5)          # 画板
│   ├── cardkit/     (5)          # 消息卡片
│   ├── bot/         (1)          # 机器人（SDK 未支持）
│   ├── ai/          (4)          # AI（语音/翻译/OCR）
│   ├── mail/        (4)          # 邮箱
│   └── auth/        (5)          # 用户 OAuth / user_access_token / check_status
├── references/                    # 参考文档
│   ├── skills/                    # 17 个子技能文档（由 SKILL.md 索引）
│   ├── architecture.md            # 技术架构（本文件）
│   ├── api-inventory.md           # API 清单
│   ├── docx-block-types.md        # DocX 块类型参考
│   ├── bitable-field-types.md     # Bitable 字段类型参考
│   └── README.md                  # 面向人的安装指南
├── assets/                        # 模板与资源
│   └── config.example.json        # 配置文件模板
└── config.json                    # 运行时凭证（.gitignore）
```

**总计 263 个业务脚本（`scripts/**/*.cjs` 不含 `lib/client.cjs`），17 个子技能。**

## 共享模块 (scripts/lib/client.cjs)

| 导出 | 签名 | 说明 |
|------|------|------|
| createClient | () → Client | 从 config.json 读取凭证，创建 SDK Client |
| loadConfig | () → object | 返回完整配置（含 **oauthRedirectUri**、**userAuthExtension**、**defaultAuthMode** 等） |
| envTriBool | (envName, fileVal, defaultVal?) → boolean | 解析 `IFLYTEK_*` 三态布尔，供配置项与环境变量组合 |
| defaultAccountsBase | (domain?) → string | 由 API `domain` 推导授权页 `accounts` 域名 |
| resolveAuthMode | (options?) → `tenant/user/auto` | 解析脚本级认证模式；优先级 `IFLYTEK_AUTH_MODE` > `config.defaultAuthMode` > `tenant` |
| getUserTokenStoragePath | () → string | `.user_access_token.json` 等落盘路径 |
| saveUserAccessTokenFile | (payload) → string | 合并写入用户 token 文件 |
| resolveUserAccessToken | () → string 或 null | 环境变量优先，否则读落盘文件 |
| getCallOptionsForMode | (options?) → object 或 undefined | 按 `tenant/user/auto` 解析 SDK 第二参数；`tenant` 为 `undefined` |
| getUserTokenCallOptions | (options?) → object 或 undefined | 兼容导出；当前等价于 `getCallOptionsForMode()` |
| buildOAuthAuthorizeUrl | (params) → string | 拼接浏览器 OAuth 授权 URL |
| buildAuthorizeUrlFromConfig | () → string 或 null | 用当前配置生成授权 URL（缺 redirect 则 null） |
| printAuthorizeUrlForUser | (url, headline?) → void | **stdout** 打印授权说明 + 完整 URL（供用户/Agent 转达） |
| exitWithUserAuthHelp | (reason?) → never | **stdout** 人读链接 + **stderr** JSON，exit 1 |
| getRevision | (client, docId, requestOptions?) → number | 获取文档 revision_id |
| sleep | (ms=200) → Promise | 限流等待 |
| readJsonInput | () → object | 读取 JSON 输入（优先 stdin，兼容 INPUT_JSON 文件路径） |
| writeOutput | (obj) → void | JSON → stdout |
| writeError | (err) → void | 结构化错误输出（error + code + hint）→ stderr，exit 1 |
| paginateAll | (callFn, itemsKey?, pageSize?) → array | 通用分页收集 |
| collectAuthDiagnostics | () → object | **只读**：配置/token/scope/过期态势 JSON，供 `check_status.cjs` 与 Agent 预检 |
| clearSavedUserTokenFile | () → void | 删除落盘用户 token 文件（内部与用户态自愈使用，亦可被高级脚本显式调用） |
| runWithAuthMode | (async run, options?) → Promise | 按 `tenant/user/auto` 执行 API；`user` 模式支持清票 + 本地 OAuth + 重试，`auto` 可在坏票时回退 `tenant` |
| runWithUserAuthRetry | (async run, options?) → Promise | 兼容包装；当前内部委托到 `runWithAuthMode()` |

配置加载优先级：环境变量 > config.json。

**原子化与耦合**：业务脚本仍以「单 API + writeOutput」为主；认证策略（模式解析、静默 reconcile、重试）集中在 `client.cjs`。**DocX（15）、Bitable（32）、Sheet（13）、Drive（26）、Wiki（13）与 Comment（8）** 已全部在调用 SDK 时按 **`getCallOptionsForMode()`** 传入第二参数：默认 **`tenant`**，显式 **`IFLYTEK_AUTH_MODE=user`** 时强制用户身份，**`auto`** 在本地有 token 且允许 `userAuthExtension` 时使用用户身份，否则回退应用身份；其中 **`get_document` / `get_raw_content` / `write_document`** 另接入 `runWithAuthMode`。执行非 `scripts/auth/*` 的业务脚本前，应先运行 **`scripts/auth/check_status.cjs`**（只读）做认证预检。配置模板 `assets/config.example.json` 预设 **`oauthScope`: `docx:document sheets:spreadsheet bitable:app drive:drive wiki:wiki`**（与创建文档/表格、电子表格读写、上传素材、Wiki/权限接口等常见需求对齐，可按只读场景删减）。

## 设计本质原则

以下三条是驱动本仓库所有脚本与文档形态的**真实意图**；后续章节的「原子化 / 隐式 / hints」措辞都服务于这三条。审阅改动时，先对照这三条再看代码形态，避免把"行数多"、"自动化"、"非纯 JSON 输出"这类表象误判为偏差。

1. **原子化脚本 = 让 AI 选择对应脚本 + 固化产物**
   - 目标不是"代码行数少"或"每脚本一个函数"的教条，而是把每个能力做成 **AI 可识别、可挑选**的明确入口；最佳实践固化进脚本，AI 不再自己拼装调用链。
   - 评判标准："AI 从 hint 拿到这个入口后，能不能一次调用完成目标"。
   - 推论：完整子系统（如 OAuth 本地回调闭环 = HTTP 监听 + 换票 + 落盘 + 用户引导页）作为单脚本是**合理**的；把它拆成多个小脚本让 AI 自己编排反而错。

2. **隐式操作 = 减少用户打扰 + 避免 AI 错决策**
   - 凡是已有"最佳实践"的步骤，就不应让 AI 每次重新决策。自动化路径（静默刷新、条件触发、守卫式回退）是降低 AI 试错成本与用户中断次数的手段，**不是"隐藏状态"**。
   - 隐式操作必须同时满足：**可见的守卫条件**（什么情况下才会触发）、**明确的失败兜底**（何时退回显式路径）、**无长期副作用**（进程退出后状态清零或落盘到已知位置）。
   - 例：`IFLYTEK_AUTH_MODE=user` 缺 token 时，client.cjs 仅在 `redirectUri` 为 localhost 且 `IFLYTEK_AUTO_USER_AUTH != 0` 时才以 `child_process.spawnSync` 拉起 `oauth_local_callback.cjs`，失败走 `exitWithUserAuthHelp`（见 [执行模型与隔离约束](#执行模型与隔离约束) 对 execFile/spawn 的允许条款）。

3. **Hints = AI 操作稳定性 + 减少 AI 操作轮数**
   - Hints 不是为了省 token，是省 round-trip 与试错。任何能让 AI 一次拿到结果或一次拿到"下一步可执行命令"的设计都优于"先报错再重试"。
   - 评判标准：把 hint 塞给一个**不读** SKILL.md 的 Agent，它能否凭这个输出直接做对下一步。
   - 推论：当操作必须由**人类**完成（OAuth 浏览器登录）时，hint 需要同时承载"AI 继续执行"与"AI 转达用户"两条路径，见"Hints 设计规范"中的[人工动作类 hint](#人工动作类-hint-user_action)。

## 脚本开发规范

### 模板

```javascript
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const param = process.env.PARAM;
  if (!param) { console.error('ERROR: PARAM required'); process.exit(1); }
  const res = await client.<namespace>.<resource>.<method>({
    path: { ... },
    params: { ... },
    data: { ... },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
```

### SDK 方法名规则

`@larksuiteoapi/node-sdk` 方法名使用 **camelCase**，REST API 路径使用 snake_case。参数 key 仍为 snake_case。

| REST 路径 | SDK 方法 |
|----------|---------|
| `raw_content` | `rawContent` |
| `batch_update` | `batchUpdate` |
| `transfer_owner` | `transferOwner` |
| `upload_all` | `uploadAll` |

**例外：部分顶层命名空间使用 snake_case**
- `client.speech_to_text`（不是 `speechToText`）
- `client.optical_char_recognition`（不是 `opticalCharRecognition`）

**验证方法名**（开发前必须执行）：

```bash
node -e "const {Client}=require('@larksuiteoapi/node-sdk'); const c=new Client({appId:'x',appSecret:'x'}); console.log(Object.keys(c.<namespace>.<resource>))"
```

### 分页 page_size 上限

不同模块的 page_size 上限不同，**不能统一用 500**：

| 模块 | page_size 上限 | 说明 |
|------|---------------|------|
| docx | 500 | 默认 |
| bitable | 500 | 默认 |
| drive | 200 | 文件列表 |
| im (群组/成员) | **100** | 已踩坑，超过报 400 |
| im (消息列表) | **50** | message.list 上限 50，超过报 99992402 |
| contact | 100 | 用户/部门列表 |
| calendar | 500 | 默认 |
| approval | 100 | 实例/任务查询 |
| task | 100 | 任务/清单列表 |

### SDK 未支持的 API

以下 API 在 `@larksuiteoapi/node-sdk` 中无对应方法，脚本已标注不可用：

| 脚本 | 原因 |
|------|------|
| `bot/get_bot_info.cjs` | `bot` 命名空间为空 |
| `board/get_whiteboard.cjs` | `whiteboard.get` 不存在 |
| `board/get_sharing.cjs` | `whiteboardSharing` 无方法 |
| `cardkit/get_card.cjs` | `card.get` 不存在 |
| `comment/create_reply.cjs` | `fileCommentReply.create` 不存在 |

### 已校准的修复记录

| 脚本 | 原方法 | 修正为 |
|------|--------|--------|
| `ai/file_recognize.cjs` | `client.speechToText` | `client.speech_to_text` |
| `ai/ocr_image.cjs` | `client.opticalCharRecognition` | `client.optical_char_recognition` |
| `approval/list_instances.cjs` | `instance.list` | `instance.query` |
| `approval/search_instances.cjs` | `instance.search` | `instance.query` |
| `approval/rollback_task.cjs` | `task.specifiedRollback` | `instance.specifiedRollback` |
| `task/update_task_comment.cjs` | `comment.update` | `comment.patch` |
| `task/patch_subtask.cjs` | `taskSubtask.patch` | `task.patch`（子任务即任务） |
| `task/delete_subtask.cjs` | `taskSubtask.delete` | `task.delete`（子任务即任务） |
| `cardkit/get_element.cjs` | `cardElement.get` | `cardElement.content` |
| `im/list_chats.cjs` | page_size=500 | page_size=100 |
| `im/list_messages.cjs` | page_size=500 | page_size=100 |
| `im/get_read_users.cjs` | page_size=500 | page_size=100 |
| `im/list_reactions.cjs` | page_size=500 | page_size=100 |
| `im/list_pins.cjs` | page_size=500 | page_size=100 |
| `im/get_chat_members.cjs` | page_size=500 | page_size=100 |
| `im/search_chats.cjs` | page_size=500 | page_size=100 |
| `drive/transfer_owner.cjs` | `transfer_owner` | `transferOwner` |
| `drive/get_public_permission.cjs` | DOC_TYPE 默认 `doc` | 默认应为 `docx` |

### 已验证的完整 SDK 方法清单

```
docx.document: convert, create, get, rawContent
docx.documentBlock: batchUpdate, get, list, patch
docx.documentBlockChildren: batchDelete, create, get

bitable.v1.app: copy, create, get, update
bitable.v1.appTable: batchCreate, batchDelete, create, delete, list, patch
bitable.v1.appTableField: create, delete, list, update
bitable.v1.appTableRecord: batchCreate, batchDelete, batchGet, batchUpdate, create, delete, get, list, search, update
bitable.v1.appTableView: create, delete, get, list, patch
bitable.v1.appDashboard: copy, list
bitable.v1.appTableForm: get, patch
bitable.v1.appTableFormField: list, patch

drive.v1.file: copy, createFolder, createShortcut, delete, deleteSubscribe, download,
  getSubscribe, list, move, subscribe, taskCheck, uploadAll, uploadFinish, uploadPart, uploadPrepare
drive.v1.permissionMember: auth, batchCreate, create, delete, list, transferOwner, update
drive.v1.permissionPublic: get, patch
drive.v1.media: batchGetTmpDownloadUrl, download, uploadAll, uploadFinish, uploadPart, uploadPrepare
drive.v1.meta: batchQuery
drive.v1.exportTask: create, download, get
drive.v1.importTask: create, get
drive.v1.fileStatistics: get
drive.v1.fileComment: batchQuery, create, get, list, patch
drive.v1.fileCommentReply: delete, list, update

wiki.v2.space: create, get, getNode, list
wiki.v2.spaceMember: create, delete, list
wiki.v2.spaceSetting: update
wiki.v2.spaceNode: copy, create, list, move, moveDocsToWiki, updateTitle
wiki.v2.task: get
wiki.v1.node: search

im.v1.message: create, delete, forward, get, list, mergeForward, patch, reply, update,
  urgentApp, urgentPhone, urgentSms, readUsers
im.v1.messageReaction: create, delete, list
im.v1.pin: create, delete, list
im.v1.image: create, get
im.v1.file: create, get
im.v1.chat: create, delete, get, link, list, search, update
im.v1.chatMembers: create, delete, get, isInChat, meJoin
im.v1.chatManagers: addManagers, deleteManagers
im.v1.chatAnnouncement: get, patch
im.v1.chatMenuTree: create, delete, get, sort
im.v1.chatTab: create, deleteTabs, listTabs, sortTabs, updateTabs

contact.v3.user: batch, batchGetId, create, delete, findByDepartment, get, list, patch, update
contact.v3.department: batch, children, create, delete, get, list, parent, patch, search, update
contact.v3.group: create, delete, get, memberBelong, patch, simplelist
contact.v3.groupMember: add, batchAdd, batchRemove, remove, simplelist
contact.v3.unit: bindDepartment, create, delete, get, list, listDepartment, patch, unbindDepartment
contact.v3.customAttr: list

calendar.v4.calendar: create, delete, get, list, patch, primary, search, subscribe, unsubscribe
calendar.v4.calendarAcl: create, delete, list
calendar.v4.calendarEvent: create, delete, get, instances, instanceView, list, patch, reply, search
calendar.v4.calendarEventAttendee: batchDelete, create, list
calendar.v4.freebusy: batch, list
calendar.v4.timeoffEvent: create, delete

approval.v4.approval: create, get, subscribe, unsubscribe
approval.v4.instance: addSign, cancel, cc, create, get, preview, query, searchCc, specifiedRollback
approval.v4.task: approve, query, reject, resubmit, search, transfer
approval.v4.instanceComment: create, delete, list, remove
approval.v4.externalApproval: create, get
approval.v4.externalInstance: check, create

task.v2.task: addMembers, create, delete, get, list, patch, removeMembers, tasklists
task.v2.taskSubtask: create, list
task.v2.tasklist: addMembers, create, delete, get, list, patch, removeMembers, tasks
task.v2.comment: create, delete, get, list, patch
task.v2.attachment: delete, get, list, upload
task.v2.customField: add, create, get, list, patch, remove
task.v2.section: create, delete, get, list, patch, tasks

sheets.v3.spreadsheet: create, get, patch
sheets.v3.spreadsheetSheet: find, get, moveDimension, query, replace
sheets.v3.spreadsheetSheetFilter: create, delete, get, update

board.v1.whiteboard: downloadAsImage, theme, updateTheme
board.v1.whiteboardNode: create, createPlantuml, list

cardkit.v1.card: batchUpdate, create, idConvert, settings, update
cardkit.v1.cardElement: content, create, delete, patch, update

speech_to_text.v1.speech: fileRecognize, streamRecognize
translation.v1.text: detect, translate
optical_char_recognition.v1.image: basicRecognize

mail.v1.mailgroup: create, delete, get, list, patch, update
```

### Hints 设计规范

**设计目标：让 AI 拿到脚本输出后直接执行下一步，省掉读 SKILL.md 的轮数。**

一次 Read SKILL.md 消耗的 token + 延迟 > hints 多输出的 token。hints 不是省 token，是省交互轮数。

#### 什么该放 hints

| 信息类型 | 示例 | 理由 |
|---------|------|------|
| 下一步的完整命令模板 | `APP_TOKEN='xxx' TABLE_ID='yyy' node scripts/bitable/create_field.cjs <<'EOF'...` | AI 拿到即可执行，无需查文档 |
| 运行时才知道的数据 | `default_fields`、具体 token 值 | 只有脚本运行后才产生 |
| 参数速查表 | `type: 1=文本 2=数字 3=单选...` | 省去查参考文档的一轮 |
| 防错提醒 | `字段名必须与 default_fields 一致` | 防止 AI 犯已知的错 |
| 格式能力说明 | `单元格支持: "字符串", ["a","b"]→有序列表, [{type,text}]→任意块` | 暴露协议能力，避免 AI 只用最简单的格式 |
| 文档链接 | `url: https://.../${docId}` | AI 可直接返回给用户 |

#### 人工动作类 hint（user_action）

某些操作必须由**人类**完成，AI 无法直接执行——典型场景是 OAuth 浏览器授权登录。这类 hint 的约定（描述现状，便于后续审阅理解为何 stdout 上会出现人读内容）：

- **stderr JSON** 的 hint/顶层对象中包含 `user_action` 字段，结构为 `{ title, message, steps: [string] }`。title/message/steps 由 AI 原样转达给用户，不省略、不改写（见 SKILL.md "约束 11"）。
- **stdout 同步打印**对应的人读文本（授权链接、步骤），便于在同一终端运行脚本的用户直接看到可操作内容。stdout 因此可能**同时**包含 JSON 和人读行；下游纯 JSON 消费者需要解析时走 `stderr`，或配合环境变量抑制人读输出（参考 `scripts/auth/check_status.cjs` 的 `QUIET_HUMAN=1`）。
- 业务脚本判定需要人工动作时统一走 `client.cjs` 的 `printAuthorizeUrlForUser()` / `exitWithUserAuthHelp()`，**不要**在业务脚本里重复拼装人读模板或 `user_action` JSON。
- 人工动作 hint 本质上仍服从"减少 AI 操作轮数"：Agent 一次调用即可拿到 `user_action`（自己继续还是转用户），不需要先报错再等用户手动跑另一脚本。

#### 什么不该放 hints

| 信息类型 | 理由 |
|---------|------|
| 详细的 API 文档 | 太长，超出 hints 的定位 |
| 与当前操作无关的信息 | 噪音，干扰 AI 判断 |
| 只有一种用法的简单操作 | 命令本身已经足够说明 |

#### 已实现的 hints

| 脚本 | 触发时机 | hints 内容 |
|------|---------|-----------|
| `create_app.cjs` | 成功 | add_field 命令、add_records 命令、field_types 速查、字段名防错提醒 |
| `create_document.cjs` | 成功 | write_content 命令、append_table_row（含富内容提示）、block_types、table + table_rich_cell 格式说明、callout/image/file 示例、insert_image/insert_grid 命令、mention 语法 |
| `insert_image.cjs` | 成功 | url、insert_another 命令、write_content 混排提示 |
| `insert_file.cjs` | 成功 | url、insert_another 命令、write_content 混排提示 |
| `insert_grid.cjs` | 成功 | url、add_content_to_column 命令（含列 block_id）、column_block_types 速查 |
| `batch_update_blocks.cjs` | insert_table_row 后 | 提示需要获取 cells 再填充 |
| `append_table_rows.cjs` | 部分失败 | cell_errors 详情 + 修复提示 |
| `write_document.cjs` | 块/单元格失败 | 错误码 + 具体修复动作 |
| `writeError()`（全量脚本） | API 错误 | 17 个高频错误码 → cause + fix |

#### 新增脚本时的 hints 检查清单

1. **创建类脚本**（create_xxx / insert_xxx）：输出必须包含下一步操作的完整命令（token 已填好）+ 文档 url
2. **容器/组合操作**（表格行插入等）：提示后续步骤（如"需要填充单元格"）
3. **协议有多种格式时**：必须暴露格式能力（如 table_rich_cell），否则 AI 只会用最简单的那种
4. **所有脚本**：`.catch()` 使用 `writeError()` 统一错误输出

### 错误处理

全量 263 个业务脚本统一使用 `writeError()` 输出结构化错误：

```javascript
// 统一 catch 模式
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
```

输出格式：
```json
{ "error": "错误消息", "code": 99991672, "hint": { "cause": "缺少 API scope", "fix": "去开放平台添加权限并发布" } }
```

17 个高频错误码已注册在 `client.cjs` 的 `ERROR_HINTS` 中，未命中的走 fallback 提示。

| 级别 | 处理 |
|------|------|
| Fatal（缺参数、创建失败） | `console.error` + `process.exit(1)` |
| Non-fatal（批量中单项失败） | 收集错误到结果对象 + 继续（禁止 catch 吞异常） |
| API 错误 | `writeError()` 输出 code + cause + fix |

### 执行模型与隔离约束

**设计前提：每个脚本 = 一个独立 Node.js 进程。** 线程安全、缓存隔离、资源清理均依赖此前提。

| 保障 | 机制 |
|------|------|
| 无线程冲突 | Node.js 单线程 + 进程间无共享内存 |
| 无缓存泄漏 | SDK tenant_access_token 缓存随进程退出销毁 |
| 无资源泄漏 | HTTP 连接、文件描述符由 OS 在进程退出时回收 |

**禁止项：**
- **禁止 `require()` 其他脚本的主模块** — 每个脚本在模块顶层执行 `createClient()`，`require` 会作为副作用创建不可控的 Client 实例
- **禁止将脚本改造为长驻进程的子模块** — SDK Client 无显式 destroy 方法，长驻场景需重新设计生命周期
- **禁止在同一进程内并发操作同一文档** — `getRevision()` + 写入不是原子操作，并发会导致 revision 冲突

如需组合多个操作到同一进程（如 feishu-bot-hub 集成），应通过 `child_process.execFile` 保持进程隔离，或重新设计 client.cjs 提供显式生命周期管理。

### 限流

- API 调用间隔 ≥200ms
- 分页间隔 120ms
- 429 不自动重试

### 平台约束

- 链接分享禁止 `anyone_editable`（返回 500），用 `tenant_readable` 或 `tenant_editable`
- 文档链接格式：`https://yf2ljykclb.xfchat.iflytek.com/docx/<token>`
- 代理绕过必须：`NO_PROXY="localhost,127.0.0.1,xfchat.iflytek.com,open.xfchat.iflytek.com"`

### API 行为经验（踩坑记录）

#### 电子表格 (Sheets v2)
- **v2 数据操作 API 无 SDK 原生方法**，必须用 `client.request()` 直接调 HTTP
- **写入必须传 `valueInputOption` 参数**（`USER_ENTERED` 或 `RAW`），否则 PUT 返回空对象 `{}`，看似成功但数据**未实际写入**——这是最大陷阱
- `valueInputOption` 通过 URL query params 传递（`params`），不是 request body
- RANGE 格式为 `sheetId!A1:E1`（sheetId 不是 sheet 名称，是查 query_sheets 返回的 sheet_id）
- 读取返回的 values 是二维数组，空单元格为 `null`
- 列数超过 26 时用 AA, AB... 表示（同 Excel）

#### 文档内嵌表格 (DocX Block)
- **创建时最大 9 行 x 9 列**，超出报 `invalid param`
- **超 9 行解法**：先创建 9 行，再用 `batchUpdate` + `insert_table_row` 逐行追加（已验证可突破限制）
- **column_width 只能在创建时指定**，创建后通过 patch 修改无效（API 返回成功但值不变）
- column_width 单位：页面内容区总宽约 700，`write_document.cjs` 已内置按内容加权自动计算
- **容器块自带空子块**：table_cell 和 callout 创建后自带一个空文本子块，写入内容应**更新已有子块**（batchUpdate + update_text_elements），而非新建子块（addChild），否则多一行空行
- `header_row: true` 可在创建时设置，让首行显示为表头样式
- `background_color: 3`（浅灰）适合表头背景，`align: 2`（居中）适合数据列

#### 块操作
- **批量创建块**：一次性提交多个块容易报 `field validation failed`，应逐块写入
- **callout 是容器块**：创建后自带空子块，应更新而非新建（同表格单元格），子文本不支持 `\n` 换行（多行需拆成多个子块）
- **mention 用户**：文本元素中使用 `{ mention_user: { user_id: "ou_xxx" } }` 可实现真实 @人（触发通知），`write_document.cjs` 支持 `{{mention:ou_xxx}}` 语法
- **revision_id**：每次写操作前必须获取最新值，不能缓存复用

#### 分页
- 不同模块 page_size 上限不同，不能统一用 500：
  - docx/bitable/calendar: 500
  - drive: 200
  - im/contact/approval/task: **100**（超过报 400）

#### 权限与文件
- DOC_TYPE 参数默认应为 `docx`（不是 `doc`），否则报 `Invalid parameter`
- 文档创建后转移 owner → 文档从应用云空间消失，出现在接收者个人空间
- `drive.v1.file.list` 只列出应用自己拥有的文件（已转移的看不到）

#### SDK 命名空间例外
- **部分顶层命名空间用 snake_case**：`client.speech_to_text`、`client.optical_char_recognition`（不是 camelCase）
- `bot` 命名空间为空（SDK 不支持）
- `fileCommentReply.create` 不存在（只有 delete/list/update）
