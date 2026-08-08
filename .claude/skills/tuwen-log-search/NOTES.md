# tuwen-log-search 实施笔记

## 1. 已接入的数据源

腾讯云 CLS，日志集 `aiimg`（`LogsetId: 69763418-b87b-4794-8ee5-8595ec466497`，region `ap-beijing`）：

| 主题 | TopicId | 定位 | 索引形态 | traceId |
|---|---|---|---|---|
| `aiimg-AIserver` | `8cc2543d-94c4-4bef-ab7d-7b6039d86274` | 1.0 业务 | 字段+全文都有 | `traceId`，另有一批 `context.*` 字段 |
| `tke-cls-iwky77ld-ai-imagex-service-1774007628` | `c910030f-dc2d-49fc-bd4d-7368a08a5ece` | 2.0 imageX 业务 | **只有全文索引，无字段索引** | 无独立字段，只能全文搜索 |
| `tke-cls-iwky77ld-ai-thor-1774003205` | `c44f45a2-7e53-4db6-bf90-51ebc8d316a3` | 2.0 imageX 工作流 | 只有字段索引，无全文 | `traceId`/`spanId`/`p_span_id`/`serviceName` |

走已有的 `cls-mcp-server` MCP，无需新增凭证。三个数据源并行查、各自独立兜底，用户明确要求都查，不假设 2.0 取代 1.0。

## 2. 与 NOTES 原始记录的出入（实测发现，2026-08-08）

- `aiimg` 日志集实际有 8 个主题，除已接入的三个外还有 `aiimg-nginx`/`apisix`/`tke-cls-...-flor-admin-...`/`ai-thor-dispatcher-biz`/`aiimg-tke`，用户确认不接入。
- 发现一个 NOTES 完全没提过的**独立日志集** `aiimg-zhishu`（`LogsetId: 747c16a3-a4d9-4be4-9c92-9699084c2382`，4 个主题：`aiimg-luke-biz`/`aiimg-c3po-log`/`aiimg-c-r2d2-log`/`aiimg-c-luke-log`）。命名风格（luke/c3po/r2d2）和批改团队阿里云 SLS 那边（`aicorr-gb-luke-log` 等）高度相似，疑似"智枢平台"共用的日志空间，不确定是否属于图文团队。**用户明确本次不处理，只处理已知的三个主题**。
- 三个已接入主题的索引形态差异很大（见上表），不是统一形态，写 SKILL.md 时按各自实际索引配置分别处理，没有用同一套查询逻辑套用。

## 3. 待验证/待完善

- `aiimg-zhishu` 日志集如果之后确认属于图文团队，需要先搞清楚它和"智枢平台"的关系、以及和批改团队阿里云那边的 luke/c3po/r2d2 命名是否指向同一套后端，再决定怎么接入。
- `imagex-service`（2.0业务）主题没有字段索引，如果之后该主题的索引配置改了（加上了字段索引），需要回来更新 SKILL.md 第 2 节的查询策略。

## 4. 更新记录

| 日期 | 更新内容 |
|---|---|
| 2026-08-07 | 记录图文团队日志主题名称（占位阶段） |
| 2026-08-08 | 实测确认 `aiimg` 日志集实际主题结构和三个已接入主题的索引形态差异；发现未提及的 `aiimg-zhishu` 日志集，用户确认不处理；用户确认 1.0/2.0 三个主题都查，不假设 2.0 取代 1.0；正式创建 SKILL.md，接入 unified-log-search 路由表 |
