# ③ 检索日志（Retriever 抽象 + 多实现）

生产平台是 CLS **私有化部署**（无 OpenAPI/密钥入口，MCP 走不通）。用户账号密码登录后，Playwright 接管浏览器会话可直达生产 `ai-log` 日志集，已端到端跑通（见 `retrievers/cls_playwright_retriever.md`）。

## 接口形状
```
Retriever(线索, 时间窗) → 归一化日志记录[]
  归一化记录 = { time, level, service, message, raw }
```
④ 分析只吃归一化记录，对日志来源无感知。

## 决策
1. **不预先做多云分类**（不提前拆腾讯云 / 学习机 zip）——遵循「抽象应待第二个真实来源出现后再落地」，避免照单一实现的形状生长。
2. **切换开关**：环境变量 `TPD_LOG_SOURCE`（`cls-web` 生产 / `cls` 个人测试 / `mock` 离线）。主流程不动。
3. **来源选择**：
   - `TPD_LOG_SOURCE=cls-web`（**生产默认**）→ Playwright 驱动私有化 CLS 检索页，见 `retrievers/cls_playwright_retriever.md`
   - `TPD_LOG_SOURCE=cls` → 公有云 CLS MCP，**仅个人测试账号可用**（生产私有化无密钥），见 `retrievers/cls_retriever.md`
   - `TPD_LOG_SOURCE=mock` → 离线演示/无网络时用，见 `retrievers/mock_retriever.md`

## 三个实现
- **`retrievers/cls_playwright_retriever.md`（生产真实，已跑通 2026-07-22）**：Playwright 接管已登录会话 → 构造检索页 URL（`interactiveQueryBase64` 承载过滤/SQL）→ 读页面命中条数与原始日志行 → 归一化。生产平台唯一可行通道。
- **`retrievers/cls_retriever.md`（公有云 MCP，个人测试账号）**：完整 CLS MCP 调用序列、@ 分词坑实测规则、LogJson→归一化映射。生产私有化平台不适用（无 OpenAPI/密钥）。
- **`retrievers/mock_retriever.md`（离线占位）**：预设归一化日志，无网络或纯演示后半链时用。

## 检索硬规则（真实 Retriever 落地时必须遵守，承袭飞书 spec）
- **前置闸门②（检索的第 0 步）**：进检索前 MUST 已有确定的目标主题（来自 ② 的产品线→主题映射）。**映射未知 → 直接停，不检索、不默认查 aicorr-c、不挑个主题试**（见 `clue-extraction.md` 闸门②）。「查错主题查空」会伪装成「无日志」。
- **traceId 走语句模式提交 CQL**（Playwright 侧关键，2026-07-22 实测修正）：用 `traceId:tencentyun@<uuid>` 语句检索，**禁止拼 `interactiveQueryBase64` 的 filters INCLUDE**——filter 对 `@` 会静默匹空，导致「明明有日志却查空」的假阴性（详见 `cls_playwright_retriever.md`）。MCP 侧对应用双引号短语检索。
- **检索时间窗策略（2026-07-23 优化）**：
  - **首次检索**：使用提取到的时间（优先级：工单描述 > 备注 > TPD 字段）± 2 小时
  - **首次失败后**：立即扩大到 ± 7 天（或日志保留期上限）
  - **理由**：避免因时间不准确导致多次尝试，直接覆盖保留期内的全部可能时间范围
  - **实测案例**：51408 用 TPD 字段时间检索失败（相差 23 小时），扩大到工单描述时间 ±1 天后成功找到 4 条日志
- **索引能力逐主题确认**：实测同一日志集下各主题索引态不同（有的字段索引、有的全文索引、有的都没有）。报错 `not indexed` 是查询错误不是「无日志」；未索引主题查不了,换主题或请运维建索引（只对新日志生效）。
- 检索前先 `DescribeIndex` 确认字段已建索引、分词器与查询口径一致（`@` 分词坑会静默返回空）。
- 先换算时间戳；`Sort=asc` 时序正序返回，使调用链可读。
- 检索前确认日志保留期；故障时间早于保留期 → 报「日志已过保留期」，不给基于空结果的结论。
- `DescribeTopics` 确认主题存在，不假设主题名。
- 空结果归因：先用 `Query=*` 确认时间窗内主题有数据，再区分「时间窗错误 / 主题错误 / 索引分词问题 / 确实无日志」。

## 后续
生产检索已通（Playwright）。下一步:提取函数封装、字段索引确认流程固化、再判断是否抽第二个来源（学习机 zip）。
