# ③ 检索日志

生产使用**白泽**（`baize.changyan.com` 日志查询看板），凭 traceId 查日志明细，Playwright 接管用户已登录会话检索。

## 接口形状
```
Retriever(线索, 时间窗) → 归一化日志记录[]
  归一化记录 = { time, level, service, message, raw }
```

归一化格式的完整定义见 `references/normalized-log-format.md`。

④ 分析只吃归一化记录，对日志来源无感知。

## 实现

**`retrievers/baize_retriever.md`（生产）**：白泽看板，凭 traceId 查明细。平台硬约束：单次日期范围 ≤1 天、查不到缩小范围/加筛选多查、仅近 1 个月。

**`retrievers/mock_retriever.md`（离线/测试）**：预设归一化日志，无网络或纯演示时用。

## 检索硬规则

**通用（所有来源）**：
- **traceId 是检索的必要锚点**：无 traceId 不进检索，改由 `utilities/notify_creator.py` 讯飞通知创建人补。
- **时间戳走工具换算**，不心算。
- **空结果归因**：先确认时间窗内确有数据，再区分「时间窗错误 / traceId 错误 / 超保留期 / 确实无日志」。
- **报错 ≠ 无日志**：查询报错（超范围等）是查询错误，不是空结果。

**白泽专属约束**：
- **单次日期范围 ≤ 1 天**（平台算力约束）
- **单次查询**：以故障时间为中心查询当天，跨日情况可查两天
- **查不到即结束**：单次查询未查到，直接报告，不重试
- **仅近 1 个月**：故障早于 1 月前 → 报「超白泽可查范围（近1个月）」
- 细则见 `retrievers/baize_retriever.md`

## 无 traceId 时不走检索

进检索的前提是 ② 已提取到 traceId。**三源扫描后无 traceId → 不进 ③ 检索**，改由 `utilities/notify_creator.py` 讯飞通知创建人回工单补 traceId（测试环境创建人=武双科），补后再走本步（见 `clue-extraction.md`「无 traceId 的处理」）。
