---
name: tpd-log-analysis
description: 排查 TPD 线上问题——用户手动 SSO 登录后，经 Playwright 从 TPD 提取 traceId+故障时间，到日志平台检索日志，按「症状→证据→根因→修复方向」四段式分析，并把问题归属/问题分类/根本原因三个定性字段回写 TPD（需用户确认）。触发场景：用户想定位/排查/分析某个线上问题或线上故障、给出 TPD 线上问题编号或详情链接、贴出 traceId 或报错现象求根因、说「帮我看下这个线上问题/工单」「这个 bug 怎么查」「为什么线上会报错」等。
license: MIT
metadata:
  author: skwu3
  version: "1.0"
  status: active
---

排查一条 TPD 线上问题：从问题编号出发，提取定位线索 → 检索日志 → 四段式分析 → 回写定性字段。

分析交付给人，回写前必须等用户确认。日志证据不足时如实标注，绝不臆断。

## 当前实现状态（2026-07-23 优化）

整条流水线机制已端到端跑通（真实问题 51198、51408）：
- ① 会话接管 / ② 提取线索：Playwright 实测通过；提取走 TPD JSON 接口(list/info/remark)批量或页面渲染回退，**三源扫 `info.data.description`+`info.data.remark`+`remark/list` 接口**（学习机 traceId 常在备注），另取 `attachmentList[].fileName` 附件名（整机日志包只记文件名），**三时间源优先级提取**（工单描述 > 备注 > TPD 字段）。**traceId 与 SN 都要抓**：traceId 缺 → 讯飞通知创建人补（`utilities/notify_creator.py`，阻断）；SN 是设备序列号（学习机类必带，作检索筛选+带入分析/回写），缺失只标注不通知不阻断
- ③ 检索日志：**生产主用平台是白泽**（`baize.changyan.com` 日志查询看板），Playwright 接管用户已登录会话，凭 traceId 查明细（见 `retrievers/baize_retriever.md`）。检索策略受白泽约束：**单次日期范围 ≤1 天**，查不到→缩小范围/加筛选分多次查，**仅近 1 个月**。原 CLS 检索页已降级备查。检索交互姿势待实测固化
- ④ 分析：基于真实 CLS 日志产出四段式报告

**数据源已打通**：生产 ai-log（主题 `口语学习C端新`、`口语学习GB端新` 等）经浏览器会话可读。检索走 `TPD_LOG_SOURCE=cls-web`。检索前 MUST 确认目标字段已建索引（未索引字段直接报错，勿当无日志）。

**关键优化（2026-07-23）**：
- 时间提取：三时间源优先级（工单描述正文 > 备注 > TPD "问题发生时间"字段），避免 TPD 字段不准导致检索失败
- 检索平台切白泽：单次日期范围 ≤1 天（算力约束），查不到→缩小范围/加筛选分多次查（平台推荐），仅近 1 个月；原「失败后扩大到±7天」作废
- 映射表闸门：严格执行"映射未知→停止并报告"，禁止手动探索或默认查询，强制维护映射表
- **traceId 口径统一**：所有问题都要求带 traceId；三源扫描后无 traceId → 讯飞通知创建人补（不再标「无法定位」跳过）
- **端侧整机日志包（zip）降级**：只记录文件名，不下载/不解包/不检索；云端日志一律凭 traceId 走白泽

---

## 触发与入口自适应

三层触发（强 → 弱）：

1. **显式**：给出问题编号（`51488` / `OI2077...`）或 TPD 详情链接（`.../onlineQuestion/Detail?id=xxx`）→ 直接进流程。
2. **意图**：「帮我看下这个线上问题」「这个 bug 怎么定位」「分析下工单 xxx」「这故障根因是什么」→ 进流程，缺编号则先问。
3. **上下文**：用户在聊某线上故障、贴了报错或 traceId → 提示「要不要我按线上问题排查流程走一遍？」

**入口自适应**（进流程后先看手头有什么）：
- 有问题编号/链接 → 走完整流程（① 起）。
- 有现象无编号 → 先用 AskUserQuestion 问「有对应的 TPD 问题编号或工单号吗？」。
- 只有 traceId → 可跳过 ①②，直接从 ③ 检索日志起。

---

## 前置：环境检查（进流程前先做）

①②③ 步依赖 Playwright MCP（`browser_*` 工具）接管浏览器。**若当前会话无 `browser_*` 工具**：

1. 在项目根创建 `.mcp.json`，挂载官方 Playwright MCP，浏览器指定 `msedge`：
   ```json
   {
     "mcpServers": {
       "playwright": {
         "command": "npx",
         "args": ["-y", "@playwright/mcp@latest", "--browser", "msedge"]
       }
     }
   }
   ```
2. **提示用户重启会话**（MCP 仅在会话启动时加载），重启后授权 Playwright MCP（可用 `/mcp` 确认状态为 `connected`）。
3. 首次 `npx -y @playwright/mcp@latest` 会联网拉包，第一次启动略慢，属正常。
4. 无需密钥：Playwright 只驱动浏览器，鉴权靠用户手动 SSO 登录（见规则 2）。

已有 `browser_*` 工具 → 跳过，直接进主流程。

---

## 主流程（6 步）

| 步 | 做什么 | 细则 |
|---|---|---|
| ① 会话接管 | 用户手动 SSO 登录，Playwright 复用其会话 | `references/session-auth.md` |
| ② 提取线索 | 从问题详情提取 traceId + SN + 问题发生时间 + 流转信息 | `references/clue-extraction.md` + `references/workflow-analysis.md` |
| ③ 检索日志 | 凭 traceId + ≤1天时间窗到白泽取归一化日志 | `references/log-retrieval.md` + `retrievers/baize_retriever.md`（生产主用）/ `cls_playwright_retriever.md`（旧CLS备查）/ `cls_retriever.md`（个人测试 MCP）/ `mock_retriever.md`（离线） |
| ④ 分析 | 四段式分析 + 三字段预填包（一次产出） | `references/analysis.md` |
| ⑤ 工单流转分析 | 基于角色/时间节点/备注历史，分析工单当前状态与下一步建议 | `references/workflow-analysis.md` |
| ⑥ 回写 | 展示预填包→用户确认→逐字段提交 | `references/writeback.md` |

每步开始前读对应 reference，不要凭记忆执行页面操作。

---

## 全局硬规则（贯穿所有步骤）

1. **不猜、不伪造**：任一环节线索/证据不足，标注「无法定位」或「证据不足」并如实报告，绝不编造 traceId、日志或根因。
1a. **认怂闸门（陌生输入不假装认识）**：遇到没见过的产品线/ID 格式，MUST 干脆停、不平滑地猜。两条硬闸门：
   - **闸门①**：只认白名单 traceId 格式（`tencentyun@<uuid>`）。不匹配白名单的疑似 ID（requestId、其他 UUID…）**列出交用户确认，禁止擅自当 traceId 检索**。「像」不是「是」。
   - **闸门②**：检索前必须已知目标主题（产品线→主题映射）。**映射未知 → 停，不默认查 aicorr-c、不挑主题试**。查错主题会把「查错地方」伪装成「无日志」，比崩溃更危险。
   （细则见 `clue-extraction.md` 闸门①② / `log-retrieval.md` 前置闸门②）
2. **SSO 不代劳**：登录动作由用户在浏览器手动完成，skill 只接管已登录会话。
3. **回写需确认**：③④ 后产出的三字段预填包，MUST 整体展示、等用户确认，再由 skill 逐个点「确定」。不自动提交。
4. **traceId 是 CLS 检索必要条件，所有问题都要求有**：提取 MUST **三源扫 `info.data.description` 正文 + `info.data.remark` 主表字段 + `remark/list` 备注接口**（见 clue-extraction）。**三源扫描后无 traceId → 不标「无法定位」跳过，而是讯飞通知创建人回工单补 traceId**（`utilities/notify_creator.py`，读 `IFLYTEK_WEBHOOK_URL`，测试环境创建人=武双科），补后再检索。无 traceId 时绝不按时间粗筛。端侧整机日志包（zip）**只记录文件名，不下载/不检索**。
5. **修复方向只交付人**：四段式的「修复方向」是自由文本，交付用户，不回写任何 TPD 字段。
6. **写操作提示风险**：回写是修改共享系统真实数据，提交前让用户知悉。
7. **白泽检索约束 + 报错≠无日志**：白泽单次日期范围 ≤1 天，查不到→缩小范围/加筛选分多次查，仅近 1 个月（早于此报「超可查范围」）。查询报错（超范围等）是查询错误不是「无日志」，别拿报错/空结果直接下结论（见 `retrievers/baize_retriever.md`）。回退 CLS 时另有字段索引/`@` 分词坑，见对应 retriever。
8. **时间戳不心算**：人读时间统一用工具换算或页面渲染值，不心算（曾误算日期，证据链塌）。
