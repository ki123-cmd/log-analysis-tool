# fuxue-log-search 实施笔记

## 1. 已接入的数据源

腾讯云 CLS，日志集 `ai-tutor`（`LogsetId: 181e72a2-275d-477d-a2cf-10154d0c1ba2`，**region ap-shanghai**）：

| 主题 | TopicId | 定位 | traceId 字段 |
|---|---|---|---|
| `ai-orion` | `c8b42840-71b4-4490-8260-b74884f2ce69` | 业务日志 | `traceId`（还有一批 `ctx.*` 业务上下文字段） |
| `ai-thor` | `e266005c-2387-463a-abaa-76cf316d9c74` | 工作流日志 | `traceId`(alias TRACEID)、`trace_id`、`request_id` |

走已有的 `cls-mcp-server` MCP，无需新增凭证。

## 2. 与 NOTES 原始猜测的出入（实测发现，2026-08-08）

原始 NOTES 猜测"ai-orion 下细分 apiserver/tools/consumer 三个模块"，实测 `ai-tutor` 日志集下真实有 12 个主题，和猜测对不上：

- 没有 `ai-orion-tools` 这个主题
- 有 `ai-orion-apiserver-alert`（带 `-alert` 后缀，像是告警专用，不是主日志）
- 有 `ai-correction-tools`/`ai-correction-service`（命名像批改团队，实际在辅学的日志集里，容易搞混）
- 有个自动生成名字的 `tke-cls-0kt396oj-ai-orion-2-1772037010`（疑似 "ai-orion" 的新版本/v2）
- 还有 `ai-diag-Aiserver-log`/`ai-diag-nginx`/`ai-tutor-mongo-log`/`ai-ps-log`/`ai-common` 等完全没提过的主题

**用户最终确认**：只用 `ai-orion`（主题本身）+ `ai-thor` 两个，不追究模块细分，不查其余 10 个主题。

## 3. 待验证/待完善

- `ai-orion`/`ai-thor` 都没有配置全文索引，只能字段查询，如果字段名和实际数据对不上（比如某天发现漏查），需要重新用 `DescribeIndex` 或查询少量样本核实。
- 其余 10 个未接入主题（尤其是疑似"v2"的 `ai-orion-2`）如果之后用户要求扩展，需要先问清楚具体用途再加，不要凭名字猜。

## 4. 更新记录

| 日期 | 更新内容 |
|---|---|
| 2026-08-07 | 记录辅学团队日志主题名称（占位阶段，含猜测性的模块细分） |
| 2026-08-08 | 实测确认 `ai-tutor` 日志集实际主题结构（12 个，和原猜测不符），用户确认只用 `ai-orion`+`ai-thor`；正式创建 SKILL.md，接入 unified-log-search 路由表 |
