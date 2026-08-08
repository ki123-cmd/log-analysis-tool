# iflytek-feishu-api — i讯飞 API 技能包

让 AI Agent（Claude Code / Copilot / Gemini CLI）直接操作 i讯飞平台。263 个原子脚本，17 个模块，覆盖文档、表格、消息、审批、日历等全场景。

## 功能概览

| 模块 | 能做什么 |
|------|---------|
| 消息 & 群组 | 发消息、@提及、管理群、群成员、Pin、Reaction |
| 文档 | 创建/读取/写入文档、块操作 |
| 电子表格 | 读写单元格、批量写入、追加行、设置样式，支持 `IFLYTEK_AUTH_MODE=tenant|user|auto` |
| 多维表格 | 表/字段/记录/视图 CRUD、批量操作 |
| 云空间 | 上传下载文件、文件夹管理、权限控制，支持用户授权访问个人资源 |
| 知识库 | 空间/节点/成员管理，支持用户授权访问私有内容 |
| 通讯录 | 查用户/部门/用户组 |
| 日历 | 日历/日程/参会人/忙闲查询 |
| 审批 | 创建/审批/转交/抄送/退回 |
| 任务 | 任务/清单/子任务/评论/附件 |
| 其他 | 消息卡片、画板、文档评论、翻译/OCR/语音识别、邮件组 |

## 安装

> **不熟悉命令行？** 没关系，安装好 Claude Code 后，把本文件夹告诉 Claude，让它帮你完成下面所有步骤。你只需要在 i讯飞开放平台上创建应用并提供凭证即可。

### 获取技能包

**方式一：Git 克隆**（适合有 Git 环境的用户）
```bash
git clone ssh://git@code.iflytek.com:30004/SE_ITSP_AUTO/AUTO-ICSP/CSP-SKILL-HUB.git
cd CSP-SKILL-HUB/iflytek-feishu-api
```

**方式二：解压 ZIP**（适合非技术人员，没有 Git 也能用）
1. 从同事或内部分享获取 `iflytek-feishu-api.zip`
2. 解压到任意目录，例如 `D:\iflytek-feishu-api`

### 步骤 1：安装 SDK

```bash
npm install -g @larksuiteoapi/node-sdk
```

### 步骤 2：创建应用

打开 [i讯飞开放平台](https://open.xfchat.iflytek.com)（公有云用 `open.feishu.cn`）：

1. 登录 → **创建应用** → 选择「企业自建应用」
2. 进入应用 → **凭证与基础信息** → 复制 `App ID` 和 `App Secret`
3. **权限管理** → 搜索并开通所需权限（见下方[权限参考](#权限参考)）
4. **应用发布** → 创建版本 → 提交审核 → 审核通过后权限才生效
5. （可选）**应用功能 → 机器人** → 开启机器人能力（发消息/入群需要）

> **注意**：每次新增权限后，都需要**创建新版本并发布**，权限变更才会生效。

### 步骤 3：配置凭证

在技能包目录下创建 `config.json` 文件（已在 .gitignore 中，不会泄露）：

```json
{
  "appId": "cli_xxxxxx",
  "appSecret": "xxxxxx",
  "domain": "https://open.xfchat.iflytek.com"
}
```

> **让 Claude Code 帮你**：告诉 Claude Code「帮我创建 config.json，App ID 是 xxx，App Secret 是 xxx」，它会自动生成。

可选字段：`defaultLinkShare`（文档链接分享权限）、`defaultOwner`（文档自动转移 owner）。

### 步骤 4：部署到 Claude Code

将技能包放到项目的 `.claude/skills/` 目录下：

```bash
# 方式一：符号链接（推荐，保持同步更新）
# Windows:
mklink /D "你的项目\.claude\skills\iflytek-feishu-api" "D:\iflytek-feishu-api"
# macOS/Linux:
ln -s /path/to/iflytek-feishu-api your-project/.claude/skills/iflytek-feishu-api

# 方式二：直接复制整个文件夹到 .claude/skills/ 下
```

> **让 Claude Code 帮你**：告诉 Claude Code「把 D:\iflytek-feishu-api 部署为技能」，它会自动完成。

### 步骤 5：验证

在 Claude Code 中输入：

```
/iflytek-feishu-api 列出我加入的群
```

如果能看到群列表，说明一切就绪。

## 权限参考

在 [i讯飞开放平台](https://open.xfchat.iflytek.com) → 进入你的应用 → **权限管理** 中搜索并开通。

| 功能 | 需要的权限 scope |
|------|----------------|
| 发消息、群管理 | `im:message`、`im:chat` |
| 云文档 DocX（用户 OAuth，与脚本一致） | `docx:document` / `docx:document:readonly` |
| 电子表格 | `sheets:spreadsheet` |
| 多维表格 | `bitable:app` / `bitable:app:readonly`（以开放平台展示为准） |
| 云空间（上传素材、文档/多维表格权限接口） | `drive:drive` |
| 知识库 | `wiki:wiki` |
| 通讯录查询 | `contact:user.base:readonly`、`contact:user.id:readonly` |
| 日历/忙闲 | `calendar:calendar` |
| 审批 | `approval:approval` |
| 任务 | `task:task` |

> 通讯录**数据权限范围**在 权限管理 → **数据权限** 中配置，控制应用能查到哪些用户/部门。

## 使用方式

部署完成后，在 Claude Code 中用自然语言操作 i讯飞：

```
/iflytek-feishu-api 创建一个文档叫"周报"
/iflytek-feishu-api 给产品运营群发一条消息说明天开会
/iflytek-feishu-api 读取这个表格 https://yf2ljykclb.xfchat.iflytek.com/sheets/shtXXX
/iflytek-feishu-api 查一下 basXXX 多维表格里所有记录
```

Claude 会自动识别意图、选择对应脚本、执行操作。

## 目录结构

```
iflytek-feishu-api/
├── config.json              # 应用凭证（不提交 git）
├── SKILL.md                 # AI Agent 技能定义（路由 + 约束 + 避坑指南）
├── scripts/                 # 263 个原子脚本
│   ├── lib/client.cjs       # 共享模块（鉴权/分页/代理绕过）
│   └── <17个模块>/           # 每个脚本 = 一个 API
├── assets/
│   └── config.example.json  # 配置模板
└── references/               # 维护者参考文档
    ├── skills/               # 17 个子技能文档
    └── ...                   # architecture.md / api-inventory.md / README.md 等
```

## 文档

- [快速集成指南](https://yf2ljykclb.xfchat.iflytek.com/docx/doxrzib8ZVyESKLpeb0TaNRWADd) — 安装部署详细教程
- `references/architecture.md` — 技术架构与脚本开发规范（维护者参考）
- `references/api-inventory.md` — 全平台 API 清单与实现状态
