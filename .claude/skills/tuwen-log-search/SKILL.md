---
name: tuwen-log-search
description: 图文团队专用日志检索 skill，覆盖腾讯云 CLS 日志集 aiimg（region ap-beijing）下三个主题：aiimg-AIserver（1.0 业务）、imageX 业务（2.0）、imageX 工作流（2.0），走已配置的 cls-mcp-server MCP 工具查询，三个数据源互相独立、并行查询，不假设 2.0 已完全取代 1.0。当用户提到"查图文的日志/traceId""图文团队报错/异常""imageX 查一下"等场景时使用。仅覆盖图文团队自己的日志系统，不适用于其他团队（如推荐、批改、辅学口语）。
---

# tuwen-log-search（图文团队专用日志检索）

## 0. 适用范围

本 skill **仅服务图文团队**，覆盖腾讯云 CLS 日志集 `aiimg`（`LogsetId: 69763418-b87b-4794-8ee5-8595ec466497`，region `ap-beijing`）下的三个主题：

| 主题 | TopicId | 定位 |
|---|---|---|
| `aiimg-AIserver` | `8cc2543d-94c4-4bef-ab7d-7b6039d86274` | 1.0 版本业务日志 |
| `tke-cls-iwky77ld-ai-imagex-service-1774007628` | `c910030f-dc2d-49fc-bd4d-7368a08a5ece` | 2.0 imageX 业务日志 |
| `tke-cls-iwky77ld-ai-thor-1774003205` | `c44f45a2-7e53-4db6-bf90-51ebc8d316a3` | 2.0 imageX 工作流日志 |

**三个数据源互相独立，并行查询，不假设 2.0 已完全取代 1.0**（用户明确要求三个都查，参照 `recommend-log-search` 里 ES 和 jyfs-trace 互不相通的处理方式）。查不到要各自兜底，不能查了一个没结果就当另一个也没有。

**⚠️ 范围说明（实测发现，已用户确认）**：`aiimg` 日志集下实际有 8 个主题，除了上面三个还有 `aiimg-nginx`/`apisix`/`tke-cls-...-flor-admin-...`/`ai-thor-dispatcher-biz`/`aiimg-tke`。另外还有一个**完全独立的日志集** `aiimg-zhishu`（4 个主题：`aiimg-luke-biz`/`aiimg-c3po-log`/`aiimg-c-r2d2-log`/`aiimg-c-luke-log`，命名风格和批改团队阿里云那边一致，疑似"智枢平台"）。用户明确本 skill **不处理** `aiimg-zhishu` 和 `aiimg` 里的其他主题，只处理上面三个；如果之后需要扩展，先向用户确认再加。

其他团队（推荐、批改、辅学、口语等）用的是各自独立的日志系统，不在本 skill 覆盖范围内。

## 1. 连接方式

走已配置好的 `cls-mcp-server` MCP（`.mcp.json` 里已有，凭证复用，不需要新增），`Region` 传 `ap-beijing`。

## 2. 字段结构（`DescribeIndex` 实测，三个主题差异很大，务必分别对待）

| 主题 | 索引形态 | traceId 字段 | 备注 |
|---|---|---|---|
| `aiimg-AIserver`（1.0） | 字段索引 + 全文索引都有 | `traceId` | 字段非常丰富，还有一大批 `context.*` 业务字段（`context.trace_id`、`context.request_id`、`context.uid` 等），字段查询和全文搜索都能用 |
| `tke-cls-...-ai-imagex-service-...`（2.0业务） | **只有全文索引，没有任何字段索引**（`Rule.KeyValue` 为 `null`） | 无独立 traceId 字段 | **必须用全文搜索（裸关键字，不带字段前缀）**，`traceId: "xxx"` 这种字段查询语法在这个主题上不成立 |
| `tke-cls-...-ai-thor-...`（2.0工作流） | 字段索引，**没有全文索引**（`Rule.FullText` 为 `null`） | `traceId`、`spanId`、`p_span_id`、`serviceName` | 只能字段查询，不能退化到全文 |

**⚠️ 三个主题的查询语法互不相同，不能用同一套逻辑套用**：
- `aiimg-AIserver` → 优先字段查询 `traceId: "<id>"`，也可以全文搜索。
- `imagex-service`（2.0业务） → 只能全文搜索，直接传 traceId 值本身，不加字段前缀。
- `ai-thor`（2.0工作流） → 只能字段查询 `traceId: "<id>"`，0 命中再试 `spanId`/`p_span_id`（如果用户给的是 spanId 而不是 traceId）。

## 3. 查询方式

用 `mcp__cls-mcp-server__TextToSearchLogQuery` 生成 CQL 时，要把"这个主题只能全文搜索"或"这个主题走字段查询"的约束告诉它（比如对 imagex-service 主题描述"不确定有没有 traceId 字段，用全文搜索"），避免它自动套用字段查询语法。再用 `mcp__cls-mcp-server__SearchLog` 执行。

## 4. 查不到时的兜底

按**每个主题单独判断**（三个主题形态都不一样，不能混着看）：

1. `aiimg-AIserver` 字段查询 0 命中 → 试一次全文搜索兜底（这个主题两种索引都有）。
2. `imagex-service`（2.0业务）全文搜索 0 命中 → 没有字段索引可以退化，直接进入 ±1 天时间范围兜底。
3. `ai-thor`（2.0工作流）字段查询 0 命中 → 试 `spanId`/`p_span_id`，仍 0 命中进入 ±1 天兜底。
4. 三个主题各自 ±1 天兜底，固定范围，不递归扩大；仍 0 命中就如实汇报"三天都未查到"。

## 5. 落盘规则

`./log-search-output/tuwen/` 目录，文件名 `<traceId>_<TopicName>_<时间戳>.json`，三个主题分开落盘。去重规则参照 `recommend-log-search` 第 7 节。

## 6. 输出汇总建议

按 **1.0 / 2.0业务 / 2.0工作流** 分开展示，各自命中总数、时间范围（北京时间）、落盘路径。命中失败信号要点名具体记录和字段，不做代码级根因推导。

## 7. 使用示例

用户请求：
```
查一下图文团队这个 traceId 的日志，2026-08-08
```

执行步骤：
1. `Region=ap-beijing`，并行查三个主题：`aiimg-AIserver`（字段查询）、`imagex-service`（全文搜索）、`ai-thor`（字段查询）。
2. 按第 4 节兜底规则分别处理 0 命中的主题。
3. 按第 6 节格式汇总展示。

## 8. 规则

- 不猜 traceId、日期——缺失就问用户。
- 三个数据源并行查、各自独立兜底，不假设 2.0 取代 1.0。
- 只查上面三个主题，不擅自扩展到 `aiimg` 的其他主题或 `aiimg-zhishu` 日志集。
- `imagex-service` 主题没有字段索引，必须用全文搜索，不能套用字段查询语法。
- 不做代码级根因推导、不做工单流转分析、不回写任何系统。
