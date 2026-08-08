---
name: pigai-log-search
description: 批改团队专用日志检索 skill，覆盖批改团队的三个云平台：① 阿里云 SLS（项目 aicorr-gb，SDK 直连）；② 腾讯云 CLS（日志集 aicorr-c-xxj-bianpai，走 cls-mcp-server MCP）；③ 华为云 LTS（智批改公共集群/批阅机集群/作业集群，复用 huawei-lts-log-search skill，不重复实现）。检索按批改团队固定的"业务→服务→编排→引擎"四层链路组织，四层并行查完后一次性汇总，不做逐层短路。当用户提到"查批改的日志/traceId""批改团队报错/异常""批改这条 trace 查一下"等场景时使用。仅覆盖批改团队自己的日志系统，不适用于其他团队（如推荐、辅学、图文口语）。
---

# pigai-log-search（批改团队专用日志检索）

## 0. 适用范围

本 skill **仅服务批改团队**，覆盖批改业务涉及的**三个云平台、共 8 个数据源**，各数据源互相独立，查不到要各自兜底，不能查了一个数据源没结果就当另一个也没有。

批改团队的排查按固定的四层链路组织：**业务 → 服务 → 编排 → 引擎**。四层之外还有一类"其他"数据源，暂不归入四层链路。

| 链路层 | 数据源 | 平台 | 查询方式 | 对应章节 |
|---|---|---|---|---|
| 业务 | `aicorr-gb-corr-log` | 阿里云 SLS | SDK 直连 | 第 2、4 节 |
| 服务 | `bp-tx-aicorr-c-xxj` | 腾讯云 CLS | `cls-mcp-server` MCP | 第 3 节 |
| 编排 | `aicorr-gb-thor-log` | 阿里云 SLS | SDK 直连 | 第 2、4 节 |
| 编排 | `tke-cls-9cxm1wex-aicorr-c-xxj-bianpai-dispatcher-1770400670` | 腾讯云 CLS | `cls-mcp-server` MCP | 第 3 节 |
| 引擎 | `aicorr-gb-luke-log` | 阿里云 SLS | SDK 直连 | 第 2、4 节 |
| 引擎 | `bp-tx-aicorr-c-ai-correction-service-biz` | 腾讯云 CLS | `cls-mcp-server` MCP | 第 3 节 |
| 其他 | `aicorr-gb-c3po-r2d2-log`（托管日志） | 阿里云 SLS | SDK 直连 | 第 2、4 节 |
| 其他 | 智批改公共集群 / 智批改批阅机集群 / 智批改作业集群 | 华为云 LTS | 复用 `huawei-lts-log-search` skill | 第 5 节 |

**检索策略：四层 + "其他"并行查完，一次性汇总展示，不做"上一层有异常就停"的逐层短路**（这点和有的团队"逐层排查"的习惯不同，是用户明确要求的）。

**层级对应关系依据**：字面含义推测（阿里云日志库/腾讯云日志主题的命名本身标注了"批改日志""编排日志""引擎日志""服务日志"），已经过用户确认。

其他团队（推荐、辅学、图文口语等）用的是各自独立的日志系统，不在本 skill 覆盖范围内。

## 1. 为什么三个平台用三种不同的接入方式

- **腾讯云 CLS**：官方提供了 `cls-mcp-server` MCP Server，已配置在 `.mcp.json` 里，直接用 `mcp__cls-mcp-server__*` 系列工具查询，不用手写 REST。
- **阿里云 SLS**：没有找到官方/靠谱第三方的 MCP Server，走 Python SDK（`aliyun-log-python-sdk`，已验证本机可用）直连，思路和 `recommend-log-search` 对自建 ES 走 curl 直连一致。
- **华为云 LTS**：批改团队的三个日志组（智批改公共集群/批阅机集群/作业集群）已经被 `huawei-lts-log-search` skill 覆盖，直接复用该 skill 的查询协议和脚本，本 skill 不重复实现华为云部分的连接逻辑。

## 2. 阿里云 SLS 连接参数

从项目根目录 `.mcp.json` 的 `aliyun_sls.env` 读取（凭证不要抄到别的文件里，`.mcp.json` 已在 `.gitignore` 中）：

```json
{
  "aliyun_sls": {
    "env": {
      "ALIYUN_ACCESS_KEY_ID": "...",
      "ALIYUN_ACCESS_KEY_SECRET": "...",
      "ALIYUN_SLS_PROJECT": "aicorr-gb",
      "ALIYUN_SLS_ENDPOINT": "cn-beijing.log.aliyuncs.com",
      "ALIYUN_SLS_REGION": "cn-beijing"
    }
  }
}
```

`ALIYUN_SLS_ENDPOINT`/`ALIYUN_SLS_REGION` 是实测确认的（`ListProject` 探测过 7 个候选地域，只有 cn-beijing 能找到 `aicorr-gb` 项目），不是猜的。

## 3. 腾讯云 CLS 连接参数

`.mcp.json` 的 `mcpServers.cls-mcp-server` 已配置好凭证，直接用 `mcp__cls-mcp-server__*` 工具，`Region` 传 `ap-beijing`。

- 日志集：`aicorr-c-xxj-bianpai`（`LogsetId: eae3cbc0-b10a-4d74-b9a5-ddce701bc787`）
- 3 个日志主题（`DescribeTopics` 实测确认）：

| TopicName | TopicId | 对应链路层 |
|---|---|---|
| `bp-tx-aicorr-c-xxj` | `52301c91-2e20-4b5b-b9df-cf510947f366` | 服务 |
| `tke-cls-9cxm1wex-aicorr-c-xxj-bianpai-dispatcher-1770400670` | `15277d62-40d1-4bfb-a143-6f38cc70f4ae` | 编排 |
| `bp-tx-aicorr-c-ai-correction-service-biz` | `e98d88dd-888c-4658-8bce-832fd340459b` | 引擎 |

### 3.1 各主题字段结构（`DescribeIndex` 实测）

- **服务**（`bp-tx-aicorr-c-xxj`）：`trace_id` 和 `traceId` 两个字段都存在，查询时两个都要试（先试 `traceId`，0 命中再试 `trace_id`）。另有 `requestId`/`request_id`。
- **编排**（`dispatcher` 主题）：`traceId` 和 `trace_id` 都有（`trace_id` 有 alias `TRACE_ID`），另有 `spanId`/`span_id`、`p_span_id`、`serviceName`。
- **引擎**（`bp-tx-aicorr-c-ai-correction-service-biz`）：只有 `traceId`（没有 `trace_id` 变体）。**这个主题符合《教育BG AI工程部业务日志采集协议规范》**：有 `responseInfo.retCode`（0=成功，非0=错误码）、`responseInfo.responseBody`、`responseInfo.errorMessage`，判断失败信号时优先看 `retCode`，参考 `unified-log-search` skill 第 3 节同款判定逻辑。

### 3.2 查询方式

用 `mcp__cls-mcp-server__TextToSearchLogQuery` 生成 CQL，再用 `mcp__cls-mcp-server__SearchLog` 查询，不要手写 CQL（字段名容易错）。示例意图："查询 traceId 为 xxx 的日志"，`TopicId` 传对应主题的 ID。

## 4. 阿里云 SLS 查询方式

### 4.1 结构化 vs 混合形态（实测区分，非常重要）

四个日志库的字段结构不一样，直接影响查询策略：

| 日志库 | 形态 | traceId 字段 |
|---|---|---|
| `aicorr-gb-luke-log`（引擎） | **结构化**：每条日志都有独立字段 | `traceId`（还有 `spanId`/`parentSpanId`/`requestId`/`svc`） |
| `aicorr-gb-c3po-r2d2-log`（托管/其他） | **结构化**：每条日志都有独立字段 | `traceId`（还有 `serviceName`） |
| `aicorr-gb-corr-log`（业务） | **混合**：大部分日志只有裸 `content` 字段，只有部分"业务事件"日志行被解析出独立字段 | `traceId`（还有 `spanId`/`requestId`/`appId`，仅覆盖部分日志） |
| `aicorr-gb-thor-log`（编排） | **混合**：同上 | `traceId`（还有 `spanId`/`parentSpanId`/`serviceName`） |

**⚠️ 关键实测结论**：对混合形态日志库，用 `traceId: "<id>"` 字段查询只能查到被解析出字段的那部分日志（实测 44 条），用**不带字段前缀的裸关键字全文搜索**同一个 traceId 能查到更多（实测 336 条，是字段查询结果的超集）。**混合形态日志库必须默认用全文搜索，不能只用字段查询，否则会漏掉大部分记录。**`content` 字段本身不能用 `content: "xxx"` 这种字段语法查（会报 `ParameterInvalid`，因为它不是 key-value 索引字段），全文搜索时不加任何字段前缀，直接传关键字即可。

结构化日志库（luke-log、c3po-r2d2-log）用字段查询 `traceId: "<id>"` 即可，不需要全文兜底。

### 4.2 查询脚本

用本目录下的 `query_sls.py`（已封装上述 结构化/混合 自动判断逻辑，已实测跑通）：

```bash
python .claude/skills/pigai-log-search/query_sls.py \
  --logstore aicorr-gb-corr-log \
  --trace-id "<traceId>" \
  --start "2026-08-07 12:00:00" \
  --end "2026-08-07 20:00:00" \
  --limit 100
```

- `--logstore` 取值：`aicorr-gb-corr-log` / `aicorr-gb-thor-log` / `aicorr-gb-luke-log` / `aicorr-gb-c3po-r2d2-log`
- 脚本内部按 `STRUCTURED_LOGSTORES`/`MIXED_LOGSTORES` 自动选择字段查询还是全文查询，不需要调用方关心
- `--start`/`--end` 是**北京时间**，脚本内部转换
- `--count-only` 只统计命中数，不落盘
- 结果自动落盘到 `./log-search-output/pigai/`，见第 6 节

### 4.3 Python 解释器

本机 `python3` 命令是 Windows Store 空壳，实际可用解释器路径需要先确认（本环境下是 `/c/Users/skwu3/AppData/Local/Programs/Python/Python311/python`，其他环境请先用 `which python3 python` 确认哪个能正常导入 `aliyun.log`）。

## 5. 华为云 LTS（复用 huawei-lts-log-search）

批改团队的三个日志组已被 `huawei-lts-log-search` skill 覆盖（`log_group_id` 已知，见该 skill 的 `NOTES.md`）：

| 日志组名称 | log_group_id |
|---|---|
| 智批改公共集群 | `7a78afaa-6cb9-44c6-877d-f535ea093250` |
| 智批改批阅机集群 | `7a1e33ab-699e-4cbb-99da-a257eaa77cc4` |
| 智批改作业集群 | `f3c468e5-b7be-4fd1-882d-1b8956cb09b5` |

**直接调用该 skill 的查询协议/脚本**（`query_lts.py --log-group "智批改公共集群" ...`），本 skill 不重复实现华为云连接逻辑。traceId 字段名该 skill 标注为"待验证"，首次查询按其第 4.3 节流程验证。

## 6. 落盘规则

- **阿里云 SLS**：`query_sls.py` 自动落盘到 `./log-search-output/pigai/`，文件名 `<traceId或query>_<logstore>_<时间戳>.json`。
- **腾讯云 CLS**：`SearchLog` 结果需要手动落盘到 `./log-search-output/pigai/`，文件名 `<traceId>_<TopicName>_<时间戳>.json`，保留完整命中记录，不做二次改写。
- **华为云 LTS**：沿用 `huawei-lts-log-search` 自己的落盘规则（`./log-search-output/huawei-lts/`），不改路径。

### 重复查询去重

参照 `recommend-log-search` 第 7 节：落盘前检查是否已存在**同 traceId + 同数据源标识 + 同日期**的文件，命中总数一致就复用旧文件不重复落盘，不一致就按新时间戳落一份新文件并说明差异。

## 7. 查不到时的兜底

按**每个数据源单独判断**，不混着看（参照 `recommend-log-search` 第 5 节"±1 天兜底的判断粒度"）：

1. 当前数据源 0 命中，但同层的另一个数据源当天已经命中同一个 traceId → 说明这条 trace 确实发生在当天，这个数据源 0 命中可能只是"这个环节没有写这条日志"，不用对它做 ±1 天兜底，直接汇报"该数据源今日 0 命中"。
2. 涉及的所有数据源当天都是 0 命中 → 每个数据源分别做 ±1 天兜底（先查 -1 天，再查 +1 天），固定 ±1 天，不递归扩大。
3. 阿里云混合形态日志库（corr-log/thor-log）0 命中时，先确认是不是用了全文搜索（不是只用了字段查询），排除"漏查"这个可能性后再判断是不是真的没有。

## 8. 输出汇总建议

按**四层链路 + 其他**的结构汇总，不要把 8 个数据源摊平列一起：

```
业务层：
  阿里云 corr-log —— 命中 N 条，落盘：xxx
服务层：
  腾讯云 bp-tx-aicorr-c-xxj —— 命中 N 条，落盘：xxx
编排层：
  阿里云 thor-log —— 命中 N 条，落盘：xxx
  腾讯云 dispatcher —— 命中 N 条，落盘：xxx
引擎层：
  阿里云 luke-log —— 命中 N 条，落盘：xxx
  腾讯云 bp-tx-aicorr-c-ai-correction-service-biz —— 命中 N 条，落盘：xxx
其他：
  阿里云 c3po-r2d2-log —— 命中 N 条，落盘：xxx
  华为云三个集群 —— （调用 huawei-lts-log-search 的结果）
```

每层内如果有数据源命中了失败信号（`level:error`、非 0 的 `retCode`、`error`/`失败`/`exception` 等关键词），点名具体是哪条记录、哪个字段，不要只说"看起来有问题"。

**不做代码级根因推导、不做工单流转分析、不回写任何系统**——和其他日志检索 skill 的边界一致。

## 9. 使用示例

用户请求：
```
查一下批改团队这个 traceId 的日志：100013f9870f0e5080b1cc07f33cbe07，2026-08-07
```

执行步骤：
1. 阿里云侧并行查 `corr-log`（业务）、`thor-log`（编排）、`luke-log`（引擎）、`c3po-r2d2-log`（其他），用 `query_sls.py`。
2. 腾讯云侧并行查 3 个主题，用 `TextToSearchLogQuery` + `SearchLog`。
3. 华为云侧调用 `huawei-lts-log-search` 查 3 个集群。
4. 按第 8 节格式汇总展示，标注各层命中情况和落盘路径。

## 10. 规则

- 不猜 traceId、日期——缺失就问用户。
- 不做逐层短路，四层 + 其他并行查完再汇总（批改团队的既定要求，和其他团队 skill 可能不同）。
- 阿里云混合形态日志库必须用全文搜索作为默认方式，不能只用字段查询。
- 不新增浏览器自动化——阿里云走 SDK 脚本、腾讯云走 MCP、华为云复用现有 skill。
- 本 skill 不修改 `huawei-lts-log-search`/`recommend-log-search` 的实现，只调用。
