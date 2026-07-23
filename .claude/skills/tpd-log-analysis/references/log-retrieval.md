# ③ 检索日志（Retriever 抽象 + 多实现）

生产主用平台是**白泽**（`baize.changyan.com` 日志查询看板），凭 traceId 查日志明细，Playwright 接管用户已登录会话检索（见 `retrievers/baize_retriever.md`）。原 CLS 私有化检索页已**降级为备查/历史参考**。

## 接口形状
```
Retriever(线索, 时间窗) → 归一化日志记录[]
  归一化记录 = { time, level, service, message, raw }
```
④ 分析只吃归一化记录，对日志来源无感知。

## 决策
1. **唯一检索来源是 CLS（云端调用流水），凭 traceId 定位**。端侧整机日志包（zip）不作为检索来源——只在 ② 记录文件名，不下载/不解包/不检索（见 `clue-extraction.md`「整机日志包：仅留文件名」）。
2. **切换开关**：环境变量 `TPD_LOG_SOURCE`（`baize` 生产 / `cls-web` 旧CLS备查 / `cls` 个人测试 / `mock` 离线）。主流程不动。
3. **来源选择**：
   - `TPD_LOG_SOURCE=baize`（**生产默认**）→ Playwright 驱动白泽看板，见 `retrievers/baize_retriever.md`
   - `TPD_LOG_SOURCE=cls-web` → 原私有化 CLS 检索页，**已降级备查**，见 `retrievers/cls_playwright_retriever.md`
   - `TPD_LOG_SOURCE=cls` → 公有云 CLS MCP，**仅个人测试账号可用**，见 `retrievers/cls_retriever.md`
   - `TPD_LOG_SOURCE=mock` → 离线演示/无网络时用，见 `retrievers/mock_retriever.md`

## 实现
- **`retrievers/baize_retriever.md`（生产主用）**：白泽看板，凭 traceId 查明细。平台硬约束：单次日期范围 ≤1 天、查不到缩小范围/加筛选多查、仅近 1 个月。检索交互姿势待实测固化。
- **`retrievers/cls_playwright_retriever.md`（已降级备查）**：原生产私有化 CLS 检索页，Playwright 驱动，语句模式 CQL。白泽上线后不再作生产主用，保留作历史参考。
- **`retrievers/cls_retriever.md`（公有云 MCP，个人测试账号）**：完整 CLS MCP 调用序列、@ 分词坑实测规则、LogJson→归一化映射。
- **`retrievers/mock_retriever.md`（离线占位）**：预设归一化日志，无网络或纯演示后半链时用。

## 检索硬规则（承袭飞书 spec；平台专属细则见各 retriever）

**通用（所有来源）**：
- **traceId 是检索的必要锚点**：无 traceId 不进检索（见下方「无 traceId 时…」）。
- **时间戳走工具换算**，不心算（曾误算日期，证据链塌）。
- **空结果归因**：先确认时间窗内确有数据（查全部或用一条已知存在的 trace 验证姿势），再区分「时间窗错误 / traceId 错误 / 索引问题 / 超保留期 / 确实无日志」。别拿空结果直接判「无日志」。
- **报错 ≠ 无日志**：查询报错（未索引、超范围等）是查询错误，不是空结果。

**白泽（生产主用）时间窗策略 —— 单次查询前后一天**：
- **单次日期范围 ≤ 1 天**（平台算力约束，不建议超一天）。
- **单次查询**：以故障时间（优先级：工单描述 > 备注 > TPD 字段）为中心取前后一天窗口 + traceId 筛选。
- **查不到即结束**：单次查询未查到日志，直接报告「在指定时间窗口（问题发生前后一天）未查询到相关日志」，不再重试、不再调整时间窗口。
- **仅近 1 个月**：故障早于 1 月前 → 报「超白泽可查范围（近1个月）」，不给空结果结论。
- 细则与待实测项见 `retrievers/baize_retriever.md`。

**CLS（已降级备查）专属**：语句模式提交 CQL（`traceId:tencentyun@<uuid>`），禁拼 `filters` INCLUDE（`@` 静默匹空）；索引态逐主题不同、`DescribeIndex` 先确认；闸门②主题映射先放行。详见 `cls_playwright_retriever.md`。这些仅在回退到 CLS 时适用。

## 无 traceId 时不走检索，通知创建人补
进检索的前提是 ② 已提取到 traceId。**三源扫描后无 traceId → 不进 ③ 检索**，改由 `utilities/notify_creator.py` 讯飞通知创建人回工单补 traceId（测试环境创建人=武双科），补后再走本步（见 `clue-extraction.md`「无 traceId 的处理」）。

## 后续
白泽为生产主用平台。下一步：实测固化白泽检索交互姿势（traceId 输入/日期设置/结果结构，见 `baize_retriever.md` 待实测清单），再做提取函数封装。
