# pigai-log-search 实施笔记

## 1. 已接入的数据源

### 1.1 阿里云 SLS（项目 aicorr-gb，region cn-beijing）

| 日志库 | 链路层 | 形态 | traceId 字段 | 备注 |
|---|---|---|---|---|
| `aicorr-gb-corr-log` | 业务 | 混合（大部分只有裸 content） | `traceId`（仅覆盖部分日志） | 默认用全文搜索，实测同一 traceId 全文 336 条 vs 字段查询 44 条 |
| `aicorr-gb-thor-log` | 编排 | 混合 | `traceId`（仅覆盖部分日志） | 同上，默认全文搜索 |
| `aicorr-gb-luke-log` | 引擎 | 结构化 | `traceId` | 每条都有独立字段，还有 spanId/parentSpanId/requestId/svc |
| `aicorr-gb-c3po-r2d2-log` | 其他（托管日志） | 结构化 | `traceId` | 每条都有独立字段，还有 serviceName |

- Endpoint：`cn-beijing.log.aliyuncs.com`（实测确认，`ListProject` 探测了 7 个候选地域，只有 cn-beijing 命中）
- 凭证存放：`.mcp.json` 的 `aliyun_sls.env`，用户提供的 AK/SK，2026-08-08 写入
- 走 Python SDK `aliyun-log-python-sdk`（本机 0.9.48），不走 MCP（没找到官方 SLS MCP）
- 查询脚本：`.claude/skills/pigai-log-search/query_sls.py`，已用真实 traceId（`100013f9870f0e5080b1cc07f33cbe07`）跑通验证

### 1.2 腾讯云 CLS（日志集 aicorr-c-xxj-bianpai，region ap-beijing）

| TopicName | TopicId | 链路层 | traceId 字段 |
|---|---|---|---|
| `bp-tx-aicorr-c-xxj` | `52301c91-2e20-4b5b-b9df-cf510947f366` | 服务 | `trace_id` 和 `traceId` 都有 |
| `tke-cls-9cxm1wex-aicorr-c-xxj-bianpai-dispatcher-1770400670` | `15277d62-40d1-4bfb-a143-6f38cc70f4ae` | 编排 | `traceId`/`trace_id` 都有，另有 spanId/span_id |
| `bp-tx-aicorr-c-ai-correction-service-biz` | `e98d88dd-888c-4658-8bce-832fd340459b` | 引擎 | 只有 `traceId`；符合《教育BG AI工程部业务日志采集协议规范》，有 `responseInfo.retCode` |

- `LogsetId`：`eae3cbc0-b10a-4d74-b9a5-ddce701bc787`
- 走 `.mcp.json` 里已有的 `cls-mcp-server` MCP，凭证之前已配置好，本次直接复用
- 字段结构通过 `DescribeIndex` 实测确认（2026-08-08）

### 1.3 华为云 LTS（复用 huawei-lts-log-search）

批改团队三个日志组已经在 `huawei-lts-log-search` skill 里，本 skill 直接调用，不重复实现：

| 日志组 | log_group_id |
|---|---|
| 智批改公共集群 | `7a78afaa-6cb9-44c6-877d-f535ea093250` |
| 智批改批阅机集群 | `7a1e33ab-699e-4cbb-99da-a257eaa77cc4` |
| 智批改作业集群 | `f3c468e5-b7be-4fd1-882d-1b8956cb09b5` |

## 2. 层级对应关系（已经用户确认）

```
业务 → 阿里云 aicorr-gb-corr-log
服务 → 腾讯云 bp-tx-aicorr-c-xxj
编排 → 阿里云 aicorr-gb-thor-log + 腾讯云 dispatcher 主题
引擎 → 阿里云 aicorr-gb-luke-log + 腾讯云 bp-tx-aicorr-c-ai-correction-service-biz
其他（不进四层）→ 阿里云 aicorr-gb-c3po-r2d2-log（托管日志）+ 华为云三个集群
```

检索策略：**四层 + 其他并行查完再汇总，不做逐层短路**（用户明确要求，和某些团队"上一层有异常就停"的习惯不同）。

## 3. 环境注意事项

- 本机 `python3` 命令是 Windows Store 空壳，不可用；实际能跑 `aliyun-log-python-sdk` 的解释器是 `/c/Users/skwu3/AppData/Local/Programs/Python/Python311/python`，换机器需要重新确认。
- Git Bash 下 `/private/tmp/...` 这类绝对路径会被 MSYS 转换成意外的盘符路径（不是真实的 Windows 临时目录），和 Node 侧 Write 工具看到的路径不一致——写临时脚本时优先用项目内相对路径，不要依赖跨运行时的绝对路径映射。
- `aliyun-log-python-sdk` 的 `LogClient.list_project()` 参数是 `project_name_pattern`，不是 `project_name`；`get_log_all` 返回的 log 对象取时间戳用 `.get_time()`，不是 `.get_timestamp()`——都是实测踩过的坑。
- Windows 控制台默认编码不是 UTF-8，脚本里印中文前要 `sys.stdout.reconfigure(encoding="utf-8")`，否则输出会乱码。

## 4. 待验证/待完善

- 华为云三个集群的 traceId 字段名仍是"待验证"（`huawei-lts-log-search` 自己的 NOTES 里标注），首次真实查询时按该 skill 第 4.3 节流程验证。
- 阿里云"全文搜索是字段查询结果的超集"这个结论目前只在 `corr-log` 上用一个真实 traceId 验证过，`thor-log` 没有单独验证过（两者索引配置结构相同，按同一形态处理，如果后续发现 `thor-log` 表现不一致要回来更新 `query_sls.py` 里的 `MIXED_LOGSTORES` 逻辑）。
- 腾讯云"服务"主题 `trace_id`/`traceId` 两个字段哪个覆盖率更高没有像阿里云那样做过实测对比，目前 SKILL.md 里写的是"两个都试"，没有像阿里云一样验证出"哪个是超集"。

## 5. 更新记录

| 日期 | 更新内容 |
|---|---|
| 2026-08-07 | 记录批改团队三个云平台的日志源名称（占位阶段） |
| 2026-08-08 | 阿里云凭证实测联通、确认 endpoint/region；腾讯云字段结构实测确认；发现阿里云混合日志库全文搜索是字段查询的超集；正式创建 SKILL.md 和 query_sls.py，接入 unified-log-search 路由表 |
