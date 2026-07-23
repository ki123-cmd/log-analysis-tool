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
- ① 会话接管 / ② 提取线索：Playwright 实测通过；提取走 TPD JSON 接口(list/info/remark)批量或页面渲染回退，**双源扫 description+备注**（学习机 traceId 在备注），**三时间源优先级提取**（工单描述 > 备注 > TPD 字段）
- ③ 检索日志：**生产 CLS 已跑通**——生产平台是 CLS 私有化部署（无 OpenAPI/密钥，MCP 不可用），改由 Playwright 驱动检索页，用户账号密码登录后直达生产日志集（见 `retrievers/cls_playwright_retriever.md`）。检索策略：首次±2h，失败后直接扩大到±7天
- ④ 分析：基于真实 CLS 日志产出四段式报告

**数据源已打通**：生产 ai-log（主题 `口语学习C端新`、`口语学习GB端新` 等）经浏览器会话可读。检索走 `TPD_LOG_SOURCE=cls-web`。检索前 MUST 确认目标字段已建索引（未索引字段直接报错，勿当无日志）。

**关键优化（2026-07-23）**：
- 时间提取：三时间源优先级（工单描述正文 > 备注 > TPD "问题发生时间"字段），避免 TPD 字段不准导致检索失败
- 检索策略：首次失败后直接扩大到±7天，避免多次尝试
- 映射表闸门：严格执行"映射未知→停止并报告"，禁止手动探索或默认查询，强制维护映射表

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

## 主流程（5 步）

| 步 | 做什么 | 细则 |
|---|---|---|
| ① 会话接管 | 用户手动 SSO 登录，Playwright 复用其会话 | `references/session-auth.md` |
| ② 提取线索 | 从问题详情提取 traceId + 问题发生时间 | `references/clue-extraction.md` |
| ③ 检索日志 | 按线索+时间窗到 CLS 取归一化日志 | `references/log-retrieval.md` + `retrievers/cls_playwright_retriever.md`（生产真实）/ `cls_retriever.md`（个人测试 MCP）/ `mock_retriever.md`（离线） |
| ④ 分析 | 四段式分析 + 三字段预填包（一次产出） | `references/analysis.md` |
| ⑤ 回写 | 展示预填包→用户确认→逐字段提交 | `references/writeback.md` |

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
4. **traceId 是 CLS 检索必要条件**：无 traceId 一律标「无法定位」，不按时间粗筛。traceId 有无由**功能类型**决定非产品线——学习机评测/OCR 类**有 traceId(在备注)照常走 CLS**；纯端侧/对话类无 traceId(可走 SN+zip，未落地)。提取 MUST **双源扫 description 正文 + 备注**（见 clue-extraction）。
5. **修复方向只交付人**：四段式的「修复方向」是自由文本，交付用户，不回写任何 TPD 字段。
6. **写操作提示风险**：回写是修改共享系统真实数据，提交前让用户知悉。
7. **检索前确认字段索引**：生产 CLS 字段不一定建索引，对未索引字段查询直接报错（带 RequestId），这是查询错误不是「无日志」。别拿报错当空结果下结论。（MCP 版另有 `@` 分词坑：traceId 须双引号短语检索，见 `cls_retriever.md`。）
8. **时间戳不心算**：人读时间统一用工具换算或页面渲染值，不心算（曾误算日期，证据链塌）。
