# log-search skill 设计（白泽版）

## 背景与目标

现有 `tpd-log-analysis` skill 把"提取 TPD 工单线索 → 查询白泽日志 → 技术根因分析 → 工单流转分析 → 通知/回写/知识库"绑成一条流程，白泽检索能力被封装在这条流程内部（`globalThis.__tpdLogSkill.queryBaize/readBaizeChunk`），无法脱离 TPD 工单单独使用。

用户需要一个**独立**的、更轻量的能力：给定 `traceId`（可选）+ 日期条件，直接到日志平台检索，不依赖 TPD 工单，不做根因分析、不做回写。第一阶段只接入白泽，后续再考虑接入其他平台，但本阶段不预先设计多平台抽象层——先把白泽实现写实，等真正接入第二个平台时再抽取公共部分（YAGNI）。

## 范围

**做什么**
- 独立新 skill：`log-search`。
- 输入：`traceId`（可选）+ `date`（必填）+ `endDate`（可选，默认等于 `date`，支持多日范围）。
- 查询白泽 `/api/v1/shares/execute`，分页读取直到完整，超过 1000 条按 `truncated` 处理并询问用户如何缩小范围（缩短日期范围 / 补充 traceId），不静默截断。
- 输出：汇总统计（总条数、按 level/service 分布、时间范围、truncated 状态）直接展示；完整归一化记录写入本地 JSON 文件，不整段塞进对话上下文。

**不做什么（本阶段）**
- 不做 TPD 工单提取、技术根因分析、工单流转分析、通知/回写/知识库沉淀（这些留在 `tpd-log-analysis` 里）。
- 不支持除 `traceId`/日期外的额外过滤字段（服务类型、SN 等）——这些字段在白泽 API 里的真实参数名尚未通过页面抓包确认，本阶段不猜测，留待后续迭代。
- 不预先设计"多平台 retriever 抽象接口"目录结构，只有白泽一个平台时先具体实现。
- 不修改项目 `.mcp.json` / 不使用 `--init-script` 预注入。

## 与 tpd-log-analysis 的关系

完全独立、不共享代码：
- 新建目录 `.claude/skills/log-search/`，浏览器运行时脚本 `scripts/browser-evaluate.cjs` 自包含（查询 + 分块读取 + 归一化），命名空间为 `globalThis.__logSearchSkill`，与 `tpd-log-analysis` 的 `globalThis.__tpdLogSkill` 不冲突。
- 两个 skill 可以在同一项目里共存，互不影响。

## MCP / 浏览器运行时注入方式

`--init-script` 只能在 `.mcp.json` 里配置一份，若新 skill 也要用它，会跟 `tpd-log-analysis` 现有配置冲突（需要手动合并或切换）。

本设计选择：**不使用 `--init-script`**。每次查询前，由 skill 流程直接把完整的查询函数源码通过 `browser_evaluate` 传入执行（`browser-evaluate.cjs` 已有先例：`--emit baize-api` 一次性生成完整源码字符串的模式，本次复用同样思路）。代价是每次查询都要重新传一次函数源码，但换来的是完全不用改动共享的 `.mcp.json`，新 skill 可以直接复制到任何项目使用。

## 目录结构

```
.claude/skills/log-search/
├── SKILL.md                       # 流程入口：会话接管 → 解析输入 → 查询 → 分块读取 → 汇总输出
├── references/
│   ├── session-auth.md            # 检查 Playwright MCP 可用性 + baize.changyan.com 登录态（比 tpd-log-analysis 简化：只有一个域名，无预注入运行时检测）
│   └── normalized-log-format.md   # 归一化日志字段说明（字段命名沿用 tpd-log-analysis 现有 normalizeBaizeRecord 输出结构）
├── retrievers/
│   └── baize-retriever.md         # 查询协议：browser_evaluate 参数、返回状态、分块读取规则
├── scripts/
│   └── browser-evaluate.cjs       # 自包含运行时：query({traceId?, date, endDate?, pageSize?}) + readChunk({queryId, cursor, maxChars}) + normalize
└── tests/
    └── browser-evaluate.test.cjs  # 复用 tpd-log-analysis 现有测试风格，覆盖：traceId 可选、date==endDate 单日、date<endDate 多日、超 1000 条 truncated、no_logs
```

## 查询接口设计

`browser_evaluate` 内执行的查询函数签名（对齐现有 `baizeApiEvaluateMain` 的实现，去掉 traceId 必填限制）：

```javascript
queryLogs({ traceId, date, endDate, pageSize = 1000 })
```

- `date` 必填，格式 `YYYY-MM-DD`。
- `endDate` 可选，默认等于 `date`；允许 `endDate > date` 的多日范围（原实现强制 `endDate === date`，本次去掉这条限制）。
- `traceId` 可选；不传时查询体里不带 `TRACEID` 过滤（具体是省略该 key 还是传空数组，需要在实现阶段用当前已登录的 baize 会话实测一次真实请求确认，不能凭猜测决定）。
- 返回状态沿用现有协议：`success` / `no_logs` / `query_error` / `auth_required` / `truncated` / `cache_miss`。
- 分块读取协议（`readChunk`）与现有 `baize-retriever.md` 一致：`cursor`/`nextCursor`/`complete`/`maxChars`（256–100000）。

## 输出格式

1. **汇总**（展示给用户）：
   - 查询条件回显（traceId、date~endDate）
   - `pagination.total` / 是否 `complete` / 是否 `truncated`
   - 按 `level` 分布、按 `service` 分布
   - 记录的最早/最晚 `time`
2. **落盘文件**：完整归一化记录数组写入 `./log-search-output/<slug>_<timestamp>.json`（项目根目录下，`slug` 由 traceId 或日期范围拼出，不含敏感前缀），文件路径回显给用户。落盘前记录已经过现有的 `redactAccessToken`/`stripOcrCoords` 处理，不裸露 token。

## 证据与安全规则（沿用 tpd-log-analysis 全局规则）

1. 不猜 traceId、时间、日志、字段名；额外过滤字段的真实参数名未经抓包确认前不写入实现。
2. `no_logs` 才代表"确实没有查询结果"；`query_error`/`auth_required`/`cache_miss`/运行时缺失都不等于无日志。
3. 查询只返回 manifest 时必须用 `readChunk` 从 cursor 0 读到 `complete: true` 才能声称覆盖完整；未读完只能标注"基于部分日志"。
4. 时间缺时区按 `Asia/Shanghai` 解释，保留原始文本。
5. 登录、验证码、多因素认证均由用户在浏览器里手动完成，skill 不代填凭证。

## 后续迭代（本阶段不做，先记录意图）

- 接入白泽以外的第二个平台时，再决定是否需要抽取公共的 retriever 接口/归一化格式层。
- 额外过滤字段（服务类型、SN 等）：需要先在已登录的白泽会话里手动操作对应筛选控件，抓包确认真实请求参数名，再补充实现。
