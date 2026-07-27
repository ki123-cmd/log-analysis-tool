# ③ 检索日志

生产日志来源仅为白泽，不回退到 Mock 或历史日志。

## 查询约束

- 只执行 `queryPlan.pairs`，每个查询对只覆盖一个自然日。
- 从 TPD 提取或由用户明确提供的 traceId 只查询白泽 `traceID` 字段；即使是裸 UUID，也不改投用户ID、SN、requestId 或其他字段。
- 故障时间接近午夜时，把相邻日期作为独立候选；不默认查今天、不连续平移日期、不扫描近 30 天。
- 主要日期为 `no_logs` 时，才执行 `fallbackPairs`。
- 结果超过 1000 条时返回 `truncated`，暂停并询问如何缩小范围。

## 状态

- `success`：查询完成，完整记录已缓存到浏览器；继续读取 chunk。
- `no_logs`：查询成功且明确无数据。
- `query_error`：接口、页面、网络、参数或解析错误。
- `auth_required`：需要重新登录或重新进入看板。
- `truncated`：结果超过限制或分页未完成。
- **运行时缺失**：`globalThis.__tpdLogSkill` 不存在；检查 `--init-script` 配置并重启 MCP/Claude Code。
- `cache_miss`：queryId 已失效，重新查询后从 cursor 0 读取。

只有 `no_logs` 表示对应 traceId 和日期没有查询结果。

## 完整性

1. 检查 manifest 的 `pagination.complete`。
2. 对存在 `queryId` 的结果，从 cursor 0 连续调用 `baize-chunk`。
3. 每次使用返回的 `nextCursor`，直到 `complete: true`；不得跳号、倒序或复用旧 queryId。
4. 让每条记录的完整 `logDetail`、`responseBody` 和 `errorInfo` 进入某个分析块。
5. `oversizedRecord: true` 时，该记录会单独返回；不要因超过字符预算而丢弃。
6. 查询或 chunk 未完成时，只能标记“基于部分日志”，不得声称完整根因。

命令与返回协议见 `retrievers/baize-retriever.md`；记录字段见 `references/normalized-log-format.md`；分块后的分析方法见 `references/analysis.md`。
