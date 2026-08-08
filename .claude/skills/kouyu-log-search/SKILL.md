---
name: kouyu-log-search
description: 口语团队专用日志检索 skill，覆盖腾讯云 CLS 日志集 ai-log（region ap-beijing）下的单一主题 aioeg-logback-log（调试日志，用户指定的 topicId 6910f6b0-ab4d-493d-9bea-87dd989ea629），走已配置的 cls-mcp-server MCP 工具查询。当用户提到"查口语的日志/traceId""口语团队报错/异常"等场景时使用。仅覆盖口语团队指定的这一个日志源，不适用于其他团队（如推荐、批改、辅学图文），也不擅自扩展到 ai-log 日志集下其他团队共用的主题。
---

# kouyu-log-search（口语团队专用日志检索）

## 0. 适用范围

本 skill **仅服务口语团队**，覆盖腾讯云 CLS 的**单一主题**：

| 主题 | TopicId | LogsetId | Region |
|---|---|---|---|
| `aioeg-logback-log`（调试日志） | `6910f6b0-ab4d-493d-9bea-87dd989ea629` | `b0d55104-1d7d-469a-b40c-4ea33f696327`（日志集 `ai-log`） | `ap-beijing` |

**⚠️ 名称对照说明（实测发现的重要出入，务必留意）**：这个 topicId 在项目 NOTES.md 和用户口头确认里都被称为 `aioe-logack-log`，但通过 `DescribeTopics` 实测查到，这个 ID 对应的**真实主题名其实是 `aioeg-logback-log`**（多一个 "g"，"logack" 也应为 "logback"）。日志集里另外还存在一个名字真的叫 `aioe-logack-log` 的主题，但 ID 不同（`b2e9b083-1693-4650-bc6a-753323cc6839`），**不是**本 skill 要查的那个。查询时**认准 TopicId `6910f6b0-ab4d-493d-9bea-87dd989ea629`，不要按名字去匹配**，避免查错主题。

**⚠️ 范围说明（实测发现，已用户确认只查这一个）**：`ai-log` 日志集下实际有 16 个主题，是**多个团队共用**的日志集，混着批改团队的主题（如"智批改平台1.0（C）"、`ai-corr-nginx`）和其他含糊主题（"OE日志"、"AI能力平台2.0"、"AI诊断平台"、`aidiag-nginx-log`、`aimian-ai-logback`等）。用户明确本 skill **只查** `6910f6b0-ab4d-493d-9bea-87dd989ea629` 这一个主题，不查日志集里的其他任何主题，即使名字看起来像口语相关（如"口语学习平台"等）也不在本 skill 范围内，除非用户后续明确要求扩展。

其他团队（推荐、批改、辅学、图文等）用的是各自独立的日志系统，不在本 skill 覆盖范围内。

## 1. 连接方式

走已配置好的 `cls-mcp-server` MCP（`.mcp.json` 里已有，凭证复用，不需要新增），`Region` 传 `ap-beijing`，`TopicId` 固定传 `6910f6b0-ab4d-493d-9bea-87dd989ea629`。

## 2. 字段结构（`DescribeIndex` 实测）

字段索引：`traceId`、`methodname`、`ip`、`date`、`message`、`logger`、`application`、`exception`、`classname`、`level`、`machineName`、`traceIgnored`、`relative`、`platform`、`LogParseFailure`。看字段命名（`methodname`/`classname`/`logger`/`exception`）像是 Java 应用的 logback 调试日志，符合"调试日志"这个定位。

`DynamicIndex.Status` 为 `true`（动态索引已开启），意味着即使日志里出现了上面没列出的新字段，也能被检索到，不是完全固定的 schema。

没有配置全文索引（`Rule.FullText` 为 `null`），只能用字段查询，查 `traceId: "<id>"`。

## 3. 查询方式

用 `mcp__cls-mcp-server__TextToSearchLogQuery` 生成 CQL（`TopicId` 传 `6910f6b0-ab4d-493d-9bea-87dd989ea629`），再用 `mcp__cls-mcp-server__SearchLog` 查询。

## 4. 查不到时的兜底

1. `traceId` 字段查询 0 命中 → 按 ±1 天扩大时间范围（这个主题是"调试日志"，数据量和保留策略未知，实测前不确定滚动周期）。
2. ±1 天仍 0 命中 → 如实汇报"三天都未查到"，不再扩大，同时提醒用户"本 skill 只查这一个调试日志主题，如果需要查其他口语相关主题（如日志集里的'口语学习平台'等），需要先确认具体是哪个主题再扩展"。

## 5. 落盘规则

`./log-search-output/kouyu/` 目录，文件名 `<traceId>_aioeg-logback-log_<时间戳>.json`。去重规则参照 `recommend-log-search` 第 7 节。

## 6. 输出汇总建议

命中总数、时间范围（北京时间）、`level` 分布、落盘路径。命中失败信号（`level:error`、`exception` 字段非空）要点名具体记录，不做代码级根因推导。

## 7. 使用示例

用户请求：
```
查一下口语团队这个 traceId 的日志，2026-08-08
```

执行步骤：
1. `Region=ap-beijing`，`TopicId=6910f6b0-ab4d-493d-9bea-87dd989ea629`，查 `traceId: "<id>"`。
2. 0 命中按第 4 节兜底。
3. 汇总展示，落盘到 `./log-search-output/kouyu/`。

## 8. 规则

- 不猜 traceId、日期——缺失就问用户。
- 只查 `6910f6b0-ab4d-493d-9bea-87dd989ea629` 这一个主题，不擅自扩展到 `ai-log` 日志集下其他 15 个主题（哪怕名字看起来像口语团队的）。
- 不做代码级根因推导、不做工单流转分析、不回写任何系统。
