---
name: fuxue-log-search
description: 辅学团队专用日志检索 skill，覆盖腾讯云 CLS 日志集 ai-tutor（region ap-shanghai）下两个主题：ai-orion（业务日志）、ai-thor（工作流日志），走已配置的 cls-mcp-server MCP 工具查询，不新增连接方式。当用户提到"查辅学的日志/traceId""辅学团队报错/异常""ai-orion/ai-thor 查一下"等场景时使用。仅覆盖辅学团队自己的日志系统，不适用于其他团队（如推荐、批改、图文口语）。
---

# fuxue-log-search（辅学团队专用日志检索）

## 0. 适用范围

本 skill **仅服务辅学团队**，覆盖腾讯云 CLS 日志集 `ai-tutor`（`LogsetId: 181e72a2-275d-477d-a2cf-10154d0c1ba2`，**region ap-shanghai**，不是北京）下的两个主题：

| 主题 | TopicId | 定位 |
|---|---|---|
| `ai-orion` | `c8b42840-71b4-4490-8260-b74884f2ce69` | 业务日志 |
| `ai-thor` | `e266005c-2387-463a-abaa-76cf316d9c74` | 工作流日志 |

两个数据源互相独立，查不到要各自兜底。

**⚠️ 范围说明（实测发现，已用户确认）**：`ai-tutor` 日志集下实际有 12 个主题，除了上面两个还有 `ai-diag-Aiserver-log`/`ai-diag-nginx`/`ai-orion-apiserver-alert`/`ai-orion-consumer`/`ai-tutor-mongo-log`/`ai-correction-tools`/`ai-correction-service`/`ai-ps-log`/`ai-common`/`tke-cls-0kt396oj-ai-orion-2-1772037010` 等。用户明确只需要 `ai-orion`（主题本身，不是带 `-alert` 后缀或 `ai-correction-*` 命名的那些）和 `ai-thor` 这两个，本 skill 不查其余主题；如果之后需要扩展，先向用户确认具体是哪个主题再加。

其他团队（推荐、批改、图文口语等）用的是各自独立的日志系统，不在本 skill 覆盖范围内。

## 1. 连接方式

走已配置好的 `cls-mcp-server` MCP（`.mcp.json` 里已有，凭证复用，不需要新增），`Region` 传 `ap-shanghai`（辅学团队的日志集在上海，和批改/图文/口语的北京不同，别传错）。

## 2. 字段结构（`DescribeIndex` 实测）

- **ai-orion（业务）**：`traceId`（还有 `spanId`、`service`、`ctx.trade_id`、`ctx.trace_span`、`ctx.session_id`、`ctx.user_id` 等一批 `ctx.*` 业务上下文字段，`level`/`message` 也在）。
- **ai-thor（工作流）**：`traceId`（alias `TRACEID`）、`trace_id`、`request_id`、`level` 都有，两个字段名都要试（先 `traceId`，0 命中再试 `trace_id`）。

两个主题都没有配置 `FullText` 全文索引（`Rule.FullText` 为 `null`），只能用字段查询，不能像批改团队阿里云那边一样退化到全文搜索——如果字段查询 0 命中，只能确认是不是字段名不对（参考第 4 节），而不是切换成全文兜底。

## 3. 查询方式

用 `mcp__cls-mcp-server__TextToSearchLogQuery` 生成 CQL，再用 `mcp__cls-mcp-server__SearchLog` 查询，不要手写 CQL。`Region` 固定传 `ap-shanghai`，`TopicId` 按上面表格传对应主题的 ID。

## 4. 查不到时的兜底

1. `ai-orion` 用 `traceId` 查 0 命中，`ai-thor` 用 `traceId` 查 0 命中 → 各自再试一遍对应的备用字段名（`ai-thor` 试 `trace_id`）。
2. 两个字段名都 0 命中 → 按 `DescribeLogHistogram` 或 `SearchLog` 加大时间范围做 ±1 天兜底，两个主题分别判断，不要因为一个查到了就跳过另一个的兜底（参照 `recommend-log-search` 第 5 节的判断粒度）。
3. ±1 天仍 0 命中 → 如实汇报"三天都未查到"，不再扩大范围。

## 5. 落盘规则

沿用项目既有约定：`./log-search-output/fuxue/` 目录，文件名 `<traceId>_<TopicName>_<时间戳>.json`，`ai-orion`/`ai-thor` 分开落盘。重复查询去重规则参照 `recommend-log-search` 第 7 节：同 traceId+同主题+同日期，命中总数一致就复用旧文件。

## 6. 输出汇总建议

给用户的结果至少包含：`ai-orion`/`ai-thor` 各自的命中总数、时间范围（转北京时间说明，注意 ap-shanghai 的数据依然用北京时间对用户展示）、`level` 分布、落盘路径。命中失败信号（`level:error` 或 `message`/`ctx.error_info` 类字段里的错误关键词）要点名具体记录，不做代码级根因推导。

## 7. 使用示例

用户请求：
```
查一下辅学团队这个 traceId 的日志，2026-08-08
```

执行步骤：
1. `Region=ap-shanghai`，并行查 `ai-orion`（`traceId: "<id>"`）和 `ai-thor`（`traceId: "<id>"`，0 命中再试 `trace_id`）。
2. 按第 4 节兜底规则处理 0 命中的情况。
3. 汇总展示，落盘到 `./log-search-output/fuxue/`。

## 8. 规则

- 不猜 traceId、日期——缺失就问用户。
- 只查 `ai-orion`/`ai-thor` 这两个主题，不擅自扩展到 `ai-tutor` 日志集下的其他 10 个主题。
- 不做代码级根因推导、不做工单流转分析、不回写任何系统。
