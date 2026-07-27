---
name: tpd-log-analysis
description: 排查 TPD 线上问题。用户提供 TPD 详情链接、内部数字 ID、OI 业务编号，或 traceId 与故障日期时，接管 Playwright MCP 中由用户登录的会话，提取工单线索、查询白泽日志、分析技术根因与工单流转，并在确认后发送补充通知、回写 TPD 定性字段，或将经人工审核的结论沉淀到知识库。用于“分析线上问题”“根据 traceId 查根因”“检查工单卡点”“把这个结论存进知识库”等请求。
---

# TPD 线上问题分析

只依据本次工单与本次查询取得的日志给出结论。证据不足时停止推断，不用模拟日志、历史模式或虚构数据补齐链路。

## 流程

1. 按 `references/session-auth.md` 检查 Playwright MCP、预注入运行时与登录状态，并从 `references/environment.md` 读取入口。
2. 按 `references/clue-extraction.md` 解析输入、提取工单并生成 `queryPlan`。直接收到 traceId 与日期时，构造一个 `ready` 查询对。
3. 仅执行 `queryPlan.pairs`；按 `references/log-retrieval.md` 决定日期与完整性，按 `retrievers/baize-retriever.md` 查询并分块读取日志。
4. 按 `references/analysis.md` 分别建立每个 traceId 的技术证据链。
5. 有工单数据时，按 `references/workflow-analysis.md` 分析流转，不重新提取 TPD。
6. 合并技术证据与流转事实，逐个标注 traceId、查询日期、分页状态和证据状态。
7. 只有用户要求发送通知或回写字段时，才读取并执行 `references/writeback.md`。
8. 只有用户明确要求把经人工审核的结论写入知识库时，才读取并执行 `references/knowledge-write.md`。

日志字段结构见 `references/normalized-log-format.md`。

## 流程闸门

- `queryPlan.status` 为 `needs_confirmation` 时，展示矩阵并等待用户确认，不执行笛卡尔积查询。
- `queryPlan.status` 为 `needs_date` 时询问故障日期；为 `no_trace` 时进入待补 traceId 流程。
- 查询只返回 manifest 时，必须用 `baize-chunk` 从 cursor 0 读到 `complete: true` 后再声称日志覆盖完整。
- 运行时缺失、`query_error`、`auth_required`、`cache_miss` 均不等于无日志。
- 技术分析、流转分析和综合报告阶段只读；任何通知、页面修改或知识库写入都走写操作确认流程。
- 结论为「分析假设」「证据不足」「证据冲突」时不沉淀到知识库。

## 全局证据规则

1. 不猜 traceId、时间、日志、状态、SLA 或根因。
2. 多个 traceId 分别报告；没有证据证明同因时不合并根因。
3. 使用“已证实 / 有证据支持 / 分析假设 / 证据不足 / 证据冲突”描述证据状态。
4. 时间缺少时区时按 `Asia/Shanghai` 解释，并保留原始文本。
5. 日志原文引用保持原意；解释与原文分开。
