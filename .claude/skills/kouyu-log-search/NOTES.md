# kouyu-log-search 实施笔记

## 1. 已接入的数据源

腾讯云 CLS，日志集 `ai-log`（`LogsetId: b0d55104-1d7d-469a-b40c-4ea33f696327`，region `ap-beijing`）下**单一主题**：

| 主题（实测真实名称） | TopicId | 定位 | traceId 字段 |
|---|---|---|---|
| `aioeg-logback-log` | `6910f6b0-ab4d-493d-9bea-87dd989ea629` | 调试日志 | `traceId`，动态索引已开启 |

走已有的 `cls-mcp-server` MCP，无需新增凭证。

## 2. 与 NOTES 原始记录的出入（实测发现，2026-08-08）

- **名称对不上**：NOTES 和用户口头确认都把这个 topicId 称为 `aioe-logack-log`，但实测 `DescribeTopics` 查到这个 ID 对应的真实主题名是 `aioeg-logback-log`（多一个"g"，"logack"应为"logback"）。日志集里另有一个名字真叫 `aioe-logack-log` 的主题，但 ID 不同（`b2e9b083-1693-4650-bc6a-753323cc6839`），**不是**本 skill 要查的那个。SKILL.md 里已经用 TopicId 兜底，不靠名字匹配。
- **`ai-log` 日志集是多团队共用的**，实测有 16 个主题，混着批改团队的主题（"智批改平台1.0（C）"、`ai-corr-nginx`）和一堆含糊的（"OE日志"/"AI能力平台2.0"/"AI诊断平台"/`aidiag-nginx-log`/`aimian-ai-logback`/几个"口语学习*"主题）。**用户明确只查 `6910f6b0-...` 这一个 ID，其余 15 个（包括看起来像口语相关的"口语学习平台"等）都不处理**。

## 3. 待验证/待完善

- 如果之后用户确认日志集里其他"口语学习*"主题也需要接入，需要先逐个问清楚具体是哪个、别猜，参考图文/批改团队那种"逐条确认"的方式，不要因为名字像就自动扩大范围。
- `aioeg-logback-log` 的数据保留周期/滚动规则实测前不确定，首次真实查询、命中 0 条时按第 4 节兜底流程处理并记录实际观察到的情况。

## 4. 更新记录

| 日期 | 更新内容 |
|---|---|
| 2026-08-07 | 记录口语团队日志主题名称（占位阶段，`aioe-logack-log` 拼写有误） |
| 2026-08-08 | 实测发现 topicId 对应真实名称是 `aioeg-logback-log`，日志集是 16 个主题的多团队共用集；用户确认只查这一个 ID；正式创建 SKILL.md，接入 unified-log-search 路由表 |
