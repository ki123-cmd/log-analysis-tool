---
name: tpd-log-analysis
description: 排查 TPD 线上问题——用户手动 SSO 登录后，经 Playwright 从 TPD 提取 traceId+故障时间，到白泽日志平台检索日志，按「症状→证据→根因→修复方向」四段式分析，并把问题归属/问题分类/根本原因三个定性字段回写 TPD（需用户确认）。触发场景：用户想定位/排查/分析某个线上问题或线上故障、给出 TPD 线上问题编号或详情链接、贴出 traceId 或报错现象求根因、说「帮我看下这个线上问题/工单」「这个 bug 怎么查」「为什么线上会报错」等。
license: MIT
metadata:
  author: skwu3
  version: "1.0"
  status: active
---

排查一条 TPD 线上问题：从问题编号出发，提取定位线索 → 检索日志 → 四段式分析 → 回写定性字段。

分析交付给人，回写前必须等用户确认。日志证据不足时如实标注，绝不臆断。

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
5. **Python 依赖**：脚本依赖 `requests` 和 `playwright` 库。安装方式：
   ```bash
   pip install -r requirements.txt
   python -m playwright install msedge
   ```
6. **环境变量配置**（可选）：
   - `TPD_BASE_URL`：TPD 服务器地址（默认 https://tpd.example.com）
   - `BAIZE_DASHBOARD_URL`：白泽看板地址（默认已内置生产环境）

已有 `browser_*` 工具 → 跳过，直接进主流程。

---

## 主流程（7 步）

| 步 | 做什么 | 细则 |
|---|---|---|
| ① 会话接管 | 用户手动 SSO 登录，Playwright 复用其会话 | `references/session-auth.md` |
| ② 提取线索 | 从问题详情**一次性获取所有数据**：traceId + SN + 问题发生时间 + 流转信息（角色/状态/时间节点）<br>**优先使用** `scripts/tpd_extract.py` 脚本（1行调用），回退时参考 `references/clue-extraction.md` |
| ③ 检索日志 | 凭 traceId + ≤1天时间窗到白泽取归一化日志<br>**优先使用** `scripts/baize_query.py` 脚本（1行调用），回退时参考 `retrievers/baize_retriever.md` |
| ④ 技术分析 | 四段式分析 + 三字段预填包（一次产出） | `references/analysis.md` |
| ⑤ 工单流转分析 | 基于②已提取的流转信息，分析工单当前状态与下一步建议（无需再次访问TPD） | `references/workflow-analysis.md` |
| ⑥ 综合报告 | 合并④技术分析和⑤流转分析，产出完整报告 | 技术根因 + 流转卡点 + 下一步建议 |
| ⑦ 回写 | 展示预填包→用户确认→逐字段提交 | `references/writeback.md` |

每步开始前读对应 reference，不要凭记忆执行页面操作。

**⚠️ 优先使用封装脚本**：
- **步骤②**：优先调用 `scripts/tpd_extract.py`（一次性提取所有TPD数据）
  ```python
  from scripts.tpd_extract import TPDExtractor
  token = page.evaluate('() => JSON.parse(localStorage["Access-Token"])')
  result = TPDExtractor(token).extract_all(issue_id)
  # result 包含：trace_ids, sn, issue_time, workflow, attachments, raw
  ```

- **步骤③**：优先调用 `scripts/baize_query.py`（白泽检索归一化日志）
  ```python
  from scripts.baize_query import BaizeQuerier
  logs = BaizeQuerier(page).query_logs(
      trace_id=result['trace_ids'][0],
      date=result['issue_time'].split()[0],
      sn=result['sn']  # 可选，学习机类推荐带上
  )
  # logs = [{time, level, service, message, raw}, ...]
  ```

- **收益**：代码量从 ~130行 → 2行，Token消耗减少90%，逻辑固化避免遗漏
- **回退**：脚本不可用时，参考对应的 reference 文档手动执行 Playwright 操作

---

## 全局硬规则（贯穿所有步骤）

1. **不猜、不伪造**：任一环节线索/证据不足，标注「无法定位」或「证据不足」并如实报告，绝不编造 traceId、日志或根因。
   - **闸门①**：只认白名单 traceId 格式，不匹配白名单的疑似 ID 列出交用户确认（细则见 `clue-extraction.md`）

2. **SSO 不代劳**：登录动作由用户在浏览器手动完成，skill 只接管已登录会话。

3. **回写需确认 + 幂等保护**：三字段预填包 **必须** 整体展示、等用户确认，再逐个提交。不自动提交。回写前先读字段现值，**已有值的字段默认跳过**，未获用户明确「覆盖」指令不提交（防止覆盖他人手工修正的定性，细则见 `references/writeback.md`）。

4. **traceId 是检索必要条件**：三源扫描后无 traceId → 讯飞通知创建人补充（`utilities/notify_creator.py`）。详细提取策略见 `clue-extraction.md`。

5. **修复方向只交付人**：四段式的「修复方向」是自由文本，交付用户，不回写任何 TPD 字段。

6. **写操作提示风险**：回写是修改共享系统真实数据，提交前让用户知悉。

7. **白泽检索约束**：单次日期范围 ≤1 天，仅近 1 个月，查询报错≠无日志。详细约束见 `retrievers/baize_retriever.md`。

8. **时间戳不心算**：人读时间统一用工具换算或页面渲染值，不心算。
