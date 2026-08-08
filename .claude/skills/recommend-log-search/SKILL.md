---
name: recommend-log-search
description: 推荐团队专用日志检索 skill，覆盖推荐团队的日志平台：① 自建 Elasticsearch（Skynet 告警链路日志系统，REST API 直连，不走 MCP）；② Web 日志管理台 jyfs-trace（REST 接口直连，非页面操作）；③ 华为云 CCE/LTS（智枢平台日志，仅记录了入口名称 aiec-bp/lts-tuijian-log，查询方式尚未实现）。各平台数据源互相独立，需各自查各自兜底。当用户提到"查ES日志/查traceId/查xx号日志/检索日志"等场景时使用。仅覆盖推荐团队自己的日志系统，不适用于其他团队（如辅学、批改、口语图文）的日志系统。
---

# recommend-log-search（推荐团队专用日志检索）

## 0. 适用范围

本 skill **仅服务推荐团队**，覆盖推荐团队的**三个独立日志平台**，各平台数据源互不相通，查不到要各自兜底，不能查了
一个平台没结果就当另一个平台也没有：

| 平台 | 定位 | 对应章节 |
|---|---|---|
| **① 自建 ES**（Skynet 告警链路日志系统） | 索引 `skynet-ant-*`、`skyline-trace-flow-*`，配套 Skynet 告警平台，链路为 Skynet → Service → 飞书机器人 | 第 1~7 节 |
| **② Web 日志管理台**（`jyfs-trace`） | 页面化后台"学习机举一反三推荐 → 日志系统"，本 skill 用 REST 接口直连查询，不做 UI 操作 | 第 8 节 |
| **③ 华为云 CCE / LTS**（智枢平台） | 云容器引擎 CCE 集群管理 `aiec-bp`（智枢平台日志/工作流编排日志）+ 华为云日志服务 LTS `lts-tuijian-log`（Java 服务日志） | 第 9 节（信息待补全，尚未实现查询逻辑） |

三个平台该用哪个、还是都查：不确定用户想查哪个就**都查**（各查各的，分别汇总/落盘），用户明确说了"ES"或
"Web 管理台/日志系统后台"或"华为云/智枢平台"就只查对应那个。

其他团队（辅学、批改、口语图文等）用的是各自独立的日志系统，不在本 skill 覆盖范围内，不要用这里的连接方式/索引名/接口去查别的团队日志。

## 1. 为什么不走 MCP

`.mcp.json` 里配置的 `elasticsearch` MCP server 会对后端做产品/版本校验，本项目后端是 **ES 7.9.0**（老版本），校验不通过会直接报错
`the server is not Elasticsearch`。**因此本 skill 全程用 `curl` 直接调 ES 原生 REST API，不使用 `mcp__elasticsearch__*` 工具。**

## 2. 连接参数

从项目根目录的 `.mcp.json` 读取（不要把密码抄到别的文件里）：

```
ES_URL=http://172.30.8.25:19200
ES_USERNAME=admin
ES_PASSWORD=<见 .mcp.json 中 elasticsearch.env.ES_PASSWORD>
```

Bash 里可以直接：

```sh
ES_URL=$(grep -o '"ES_URL": *"[^"]*"' .mcp.json | cut -d'"' -f4)
ES_USER=$(grep -o '"ES_USERNAME": *"[^"]*"' .mcp.json | cut -d'"' -f4)
ES_PASS=$(grep -o '"ES_PASSWORD": *"[^"]*"' .mcp.json | cut -d'"' -f4)
```

## 3. 核心流程（四步）

1. **定索引**：按用户给的日期算出当天索引名（索引按北京时间每天滚动，格式 `YYYY.MM.dd`）。
2. **定字段**：不同索引里 traceId 字段名不同，见下表，term 精确匹配，别用 `multi_match: ["*"]`（字段太多会报
   `field expansion matches too many fields` 400 错误）。
3. **查+汇总**：curl `_search`，按 `@timestamp` 升序，汇总命中数/时间范围/关键字段分布。
4. **落盘**：把每个索引查到的完整原始命中记录（`hits.hits`）分别写入本地 JSON 文件，见下方「落盘规则」，不要只把汇总甩给用户而不留原始数据。

### 索引与字段对照表（已验证）

| 索引前缀 | 内容 | traceId 字段 |
|---|---|---|
| `skyline-trace-flow-YYYY.MM.dd` | 调用链 trace 流水（只有 `@timestamp` + `brave.action` 等，无业务日志正文） | `brave.traceId`（keyword） |
| `skynet-ant-YYYY.MM.dd` | 应用/业务日志 | `trace_id`（keyword） |

其他索引（`dubbo-topic-search-*`、`index-xxj-jzx-offline-*` 等）用途不同，非 trace 检索无需碰。不确定字段名时先
`GET <index>/_mapping` 搜 `trace`/`traceId` 关键字确认，别猜。

### 查询模板

```sh
curl -s -u "$ES_USER:$ES_PASS" -H "Content-Type: application/json" \
  -X POST "$ES_URL/<index>/_search" -m 20 \
  -d '{
    "size": 100,
    "sort": [{"@timestamp": "asc"}],
    "query": { "term": { "<field>": "<traceId>" } }
  }'
```

例：查今天 `skyline-trace-flow` 里的某个 traceId：

```sh
curl -s -u "$ES_USER:$ES_PASS" -H "Content-Type: application/json" \
  -X POST "$ES_URL/skyline-trace-flow-2026.08.07/_search" -m 20 \
  -d '{"size":100,"sort":[{"@timestamp":"asc"}],"query":{"term":{"brave.traceId":"<traceId>"}}}'
```

## 4. 日期换算注意

索引名用**北京时间**分天，但文档里的 `@timestamp` 是 **UTC**（比北京时间晚 8 小时）。所以"今天 00:00~08:00"的日志，
`@timestamp` 显示的是"昨天 16:00~24:00"，不代表查错了索引。

## 5. 查不到时的兜底

1. 当天索引 0 命中 → 再查 `索引日期 ±1` 一天（用户凌晨的操作可能落在前一天的索引里，取决于写入时机）。
2. 换了索引但还是 0 命中 → 用 `_mapping` 确认该索引到底有没有 traceId 相关字段，字段名可能不是 `trace_id`/`brave.traceId`，别死磕同一个字段名重试。

### ±1 天兜底的判断粒度

同一个 ES 数据源下有多个索引（`skynet-ant-*`、`skyline-trace-flow-*`），逐个索引单独判断，不要混在一起看：

- **该索引 0 命中，但同数据源的另一个索引当天已经命中同一个 traceId** → 说明这个 traceId 确实发生在当天，
  0 命中的索引只是"这个业务环节没有写这条日志"，属于正常情况，**不用**对这个索引再做 ±1 天兜底，直接汇报
  "该索引今日 0 命中"即可。
- **该数据源下所有相关索引当天都是 0 命中** → 才对每个索引分别做 ±1 天兜底（先查 -1 天，再查 +1 天）。
- 兜底范围固定为 ±1 天，不递归扩大到 ±2 天以上；±1 天仍 0 命中就如实汇报"三天都未查到"，别继续猜别的日期。

## 6. 输出汇总建议

给用户的结果至少包含：命中总数、时间范围（转成北京时间说明）、关键字段的分布统计（如 `brave.action` 计数），
而不是原始 JSON 甩过去（原始 JSON 落盘，见下一节）。

## 7. 落盘规则

ES 查询结果（curl 返回的完整响应，或至少 `hits.hits` 数组）必须写入本地文件，不能只在对话里展示汇总，方便用户后续复查/二次分析。
第 8 节 Web 管理台接口（`jyfs-trace/list`）的非空结果同样适用本节规则，索引名替换成一个能区分数据源的标识即可
（如 `jyfs-trace-list`）。

- **输出目录**：项目根目录下 `./log-search-output/`（不存在就用 `Write` 工具直接创建）。
- **文件命名**：`<traceId 或日期范围>_<索引名/数据源标识>_<时间戳>.json`，例如：
  `aa53973f-6c70-4f27-837b-2d705b678c88_skyline-trace-flow-2026.08.07_20260807102500.json`
- **每个命中的索引/数据源单独落一个文件**（`skynet-ant-*`、`skyline-trace-flow-*`、`jyfs-trace-list` 互相分开落盘，不要合并成一个大文件），0 命中的不用落盘。
- **文件内容**：curl 返回的原始 JSON（ES 的话至少保留 `hits.hits` 及其 `_source` 全部字段；Web 接口的话保留完整
  `data.list`），不要做二次改写/裁剪字段。
- 落盘后在给用户的汇总里附上文件路径，方便用户直接打开。

### 重复查询去重规则

落盘前先检查 `./log-search-output/` 下是否已存在**同 traceId + 同索引/数据源标识 + 同日期**前缀的文件（文件名前两段一致，时间戳段忽略）：

- **已有文件，且命中总数一致**（比对 `hits.total.value` 或 `data.total`）→ 视为同一份数据，**不重复落盘**，
  直接在汇总里复用已有文件路径。
- **已有文件，但命中总数不一致**（说明期间有新数据写入/查询条件变了）→ 按当前时间戳落一份新文件，并在汇总里
  说明"较此前文件新增/减少 N 条，新文件：xxx"，两份文件都保留，不覆盖旧文件。
- 没有同前缀文件 → 按第 7 节规则正常落盘。

## 8. 第二入口：Web 日志管理台（REST 直连版，默认方式）

推荐团队还有一个页面化的日志查询后台，跟 ES 是两套独立数据源，**查不到就是查不到，不代表 ES 那边也没有，两边都要各自兜底**。

- 页面地址：`http://172.30.8.25:26181/recommend-operation/#/xxj-jyfs-trace`
- 页面标题：个性化学习运营管理系统 → 学习机举一反三推荐 → 日志系统
- 无需登录即可查询（按钮显示"未登录"但不影响筛选/查询/接口调用）

### 默认方式：curl 直调接口

页面查询按钮背后是标准 REST 接口，**未做鉴权、无 cookie 依赖**，可以直接 curl 调用，不用走浏览器。这是默认方式，
优先用它，别再默认走 Playwright（Playwright 操作步骤降级为下面的兜底方案）。

```sh
curl -s -X POST "http://172.30.8.25:26181/recommend-operation/api/v1/jyfs-trace/list" \
  -H "Content-Type: application/json" \
  -d '{
    "startDate": "<YYYY-MM-DD>",
    "endDate": "<YYYY-MM-DD>",
    "startTime": "00:00:00",
    "endTime": "23:59:59",
    "traceIds": ["<traceId1>", "<traceId2>"],
    "page": 1,
    "pageSize": 10,
    "sortField": "call_time",
    "sortOrder": "desc"
  }'
```

要点：
- `traceIds` 是数组，天然支持一次传多个（对应页面上"最多50个逗号分隔"），批量查询不用循环调用。
- `startDate`/`endDate` **只查当前天**（两者填同一天），不做时间范围扩大兜底（原因见下方「已知情况」）。
- `pageSize` 按需调大（比如命中数多时调到 100+），别漏翻页；响应里 `data.total` 是命中总数，超过 `pageSize` 要翻页补齐。
- 响应结构：`{"code":200,"message":"操作成功","data":{"total":<N>,"page":1,"pageSize":10,"list":[...]}}`。
  `total=0` 时 `list` 为空数组，即为"今日 0 条"。
- **⚠️ `list` 非空时每条记录的字段结构尚未实测验证**（目前只验证过 0 命中的响应）。命中过真实数据后，
  务必回填这里的字段名对照（大概率对应页面表格列：TRACEID、REQUESTID、原题 OCR、原题题面、推题信息、
  调用方、调用场景、调用时间、耗时(ms)、调用状态），并同步落盘规则用哪些字段。回填前遇到非空结果，
  先如实汇报原始 JSON，不要凭页面列名猜字段结构。
- 这是通过抓包拿到的**内部接口，非公开文档契约**，字段/路径可能随后端升级变化。如果某天调用报错或返回结构突变
  （比如不再是 `{code,message,data}` 这个壳），先怀疑接口变了，回退到下面的 Playwright 兜底方案确认页面是否
  还能正常查询，别死磕同一个 curl 参数反复重试。

### 兜底方案：Playwright 操作页面

当 curl 直调失败、返回异常结构、或需要用肉眼确认页面渲染效果时，退回手动操作页面（用 `mcp__playwright__*` 工具）：

1. `browser_navigate` 到上面的页面地址。
2. 定位"筛选条件"区域里 **TraceId** 标签下的输入框（placeholder："支持多个，逗号分隔（最多50个）"，注意页面上
   TraceId 和 RequestId 两个输入框长得一样，别填错），用 `browser_type` 填入 traceId（支持逗号分隔多个，最多50个）。
3. 时间范围**只查询当前天**：点"今日"按钮（不要点近3天/近7天/近30天，也不做范围扩大兜底）。
4. 点击"查询"按钮（`browser_click`）。
5. `browser_snapshot` 读取结果：
   - 列表下方"共 N 条"是命中总数，`N 为 0` 且表格显示"暂无数据"就是没查到。
   - 有数据时表格列包含 TRACEID、REQUESTID、原题 OCR、原题题面、推题信息、调用方、调用场景、调用时间、耗时(ms)、调用状态。
   - 也可以用 `browser_network_request` 读该次查询触发的 `POST .../jyfs-trace/list` 请求的 response-body，
     比读 DOM 快，且能拿到原始 JSON 用于落盘。

### 已知情况

- 该平台的数据写入/同步可能有延迟，当天（今日）数据经常是 0 条，属于平台本身滞后，不代表查询条件错了。按本 skill
  的约定，**该平台只查当前天，0 条就如实汇报"今日 0 条"，不做时间范围扩大兜底**（这点与第 5 节 ES 的 ±1 天兜底不同，
  两套数据源的兜底策略不共用）。

## 9. 第三入口：华为云 CCE / LTS（智枢平台，信息待补全，尚未实现）

推荐团队还涉及一部分部署在华为云的日志，**目前只记录了入口名称，查询方式/鉴权/字段结构均未确认**，遇到用户明确要求查这部分时，如实告知"该数据源的查询方式还未接入，只知道日志组/日志库名称"，不要假装能查、不要编造结果。

**已知信息（用户提供，2026-08-07）**：

| 平台 | 定位 | 内容 |
|---|---|---|
| 华为云 **CCE**（云容器引擎） | 集群管理 `aiec-bp` | 智枢平台日志、工作流编排日志 |
| 华为云 **LTS**（云日志服务） | 日志组/日志流 `lts-tuijian-log` | Java 服务日志 |

**接入前需要确认的信息**（参照第 1~8 节 ES / jyfs-trace 的已验证协议补齐）：

- CCE `aiec-bp` 集群里的日志具体是通过什么方式查询——CCE 控制台日志查询？还是已经接入了华为云 LTS 统一采集？如果是后者，`aiec-bp` 和 `lts-tuijian-log` 可能本质是同一套 LTS 后端下的不同日志组，需要确认。
- 华为云 LTS 的查询方式：LTS 控制台 REST API 直连（类似本 skill 第 2 节 ES 走 curl 的思路）？还是走 SDK/MCP server？
- 鉴权方式：华为云 AK/SK（AccessKey/SecretKey）如何获取、如何配置到项目里（参照 `.mcp.json` 里 ES 连接参数的存放方式，避免明文提交到 git）。
- 日志组/日志流的滚动规则（按日期？按小时？固定不滚动？）。
- traceId（或等价标识）在这两个日志组里的字段名，实测验证过再写进 skill，不要凭猜测写死。
- 时区换算规则（参考第 4 节：索引按北京时间分天，`@timestamp` 是 UTC 这类坑，华为云 LTS 是否有类似情况待验证）。
- 查不到时的兜底策略，是否需要 ±1 天兜底。
- 落盘规则、输出目录、文件命名，沿用第 7 节的既有约定（`./log-search-output/` + `<traceId>_<数据源标识>_<时间戳>.json`），数据源标识可以用 `aiec-bp`/`lts-tuijian-log` 区分。

信息补全、经过实测验证后，把这一节改成正式的查询协议（参照第 1~7 节 ES 部分的写法：连接参数、查询模板、状态定义、兜底规则），并把第 0 节适用范围表格里"信息待补全，尚未实现查询逻辑"的备注去掉。

