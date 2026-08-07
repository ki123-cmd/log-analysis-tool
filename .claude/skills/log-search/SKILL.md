---
name: log-search
description: 大数据平台通用日志检索skill。给定 traceId 加日期/日期范围，直接到日志平台查询原始日志，不依赖工单、不做根因分析、不回写。已接入白泽（baize.changyan.com）和 eduaiplat 大模型应用开发平台日志查询（admin-assistant.eduaiplat.com，实际发请求域名 admin.eduaiplat.com）两个平台，用户没指定平台时默认两个都查，也可以让用户指定只查其中一个。用于"帮我查一下这个 traceId 的日志""8月6号到8号这个 traceId 的白泽日志""这个 traceId 在大模型应用开发平台上的日志"等直接查日志请求。traceId 是必填条件，没有 traceId 时会先提醒用户补充，不会不带 traceId 查询。
---

# log-search

大数据平台通用日志检索 skill：只做一件事，把 `traceId` + 日期条件，翻译成对日志平台的查询，返回汇总统计，并把完整记录落盘成 JSON 文件。不提取工单、不判断根因、不做任何写操作。

当前接入两个平台：
- **白泽**（`baize.changyan.com`），协议见 `retrievers/baize-retriever.md`。
- **eduaiplat 大模型应用开发平台**（外层页面 `admin-assistant.eduaiplat.com`，实际发请求/存登录态的是 iframe 内的 `admin.eduaiplat.com`），协议见 `retrievers/eduaiplat-retriever.md`。

用户没指定平台时，默认两个都查；用户明确说"只查白泽"或"只查大模型应用开发平台"时，只查那一个。以后要接入别的平台时再补 `retrievers/` 下的对应协议文件，这一版不预先设计抽象接口。

## 流程

1. **会话接管（两个平台各开一个标签页）**：确认 `mcp__playwright-isolated__browser_*` 工具可用（每次都是全新的隔离会话，靠这台机器的静默认证自动登录，不存任何账号密码/登录态快照）；用 `browser_tabs`（action: list）看现有标签。
   - **白泽标签**：不存在就新建，导航到 `https://baize.changyan.com/shareDashboard/d84da9ecd5d04d7cb1406c1ac79a4105?type=NONE`，确认落地域名是 `baize.changyan.com` 而不是跳去了 SSO。
   - **eduaiplat 标签**：不存在就新建，导航到 eduaiplat 日志查询深链，确认外层域名是 `admin-assistant.eduaiplat.com`、页面里能定位到 iframe 且 iframe 内域名是 `admin.eduaiplat.com`，并拿到 iframe 内部一个元素的 ref（后续查询要用它做 `browser_evaluate` 的 `target`）。
   - 只查用户指定的单一平台时，只用得着那一个平台的标签页，另一个平台的会话接管步骤可以跳过。
   - 后续每次查询前，用 `browser_tabs`（action: select）切到目标平台对应的标签页——两个平台的查询本质是顺序执行（同一个浏览器会话一次只能操作一个标签），不是真正并发，但同一次 skill 调用里维护两个标签页可以做到"一次问询覆盖两个平台"且不用重复登录/导航。
   - 细节见 `references/session-auth.md`。
2. **解析查询条件**：
   - `traceId`：**必填**。用户没给 traceId 就不查询，直接提醒用户补充 traceId 后再继续——不猜、不代查、不按纯日期范围扫全部日志。
   - `date`：必填，`YYYY-MM-DD`。
   - `endDate`：可选，缺省等于 `date`；用户给了范围（如"8月6号到8号"）就分别取起止日期。
   - 缺日期时直接问用户，不要瞎猜或默认今天。
   - `平台`：用户没指定平台时，默认白泽 + eduaiplat 两个都查；用户明确说"只查白泽"或"只查大模型应用开发平台"时，只查那一个。不要因为用户只说了 traceId+日期就擅自只查一个平台。
3. **查询与分块读取**：按目标平台各自的协议文档执行，两个平台相互独立，一个平台出问题不影响另一个平台继续查询和汇总。
   - **白泽**：按 `retrievers/baize-retriever.md`。一次 `browser_evaluate` 就完成查询，并且只要查到了记录就会顺带把第一批（`firstChunk`）一起带回来——多数结果一次调用就够了；只有 `firstChunk.complete === false` 时才需要再额外读后续 chunk，直到 `complete: true`。
   - **eduaiplat**：按 `retrievers/eduaiplat-retriever.md`。一次 `browser_evaluate`（`target` 指向 iframe 内部元素）内部就做完"搜索 + 逐个对话取详情"，直接返回完整记录数组，不需要分块读取。
   - **时间窗口兜底**：两个平台各自独立套用同一条规则——用原始 `date`~`endDate` 查询返回 `no_logs` 时，自动放宽成 `(date - 1天)` ~ `(endDate + 1天)` 的范围再查一次（只扩这一次，不递归继续放宽）。这一步不区分单日查询还是范围查询，都会触发。放宽后查到了记录，要在该平台的汇总里如实说明"原日期范围内无数据，以下是放宽到 X~Y 后的结果"；放宽后仍是 `no_logs`，就如实告诉用户两次都没查到（原范围 + 放宽后的范围都要写清楚），不要含糊说"没查到"。
   - 完整性规则、状态含义见各自的协议文档。
4. **汇总展示**：按平台分别汇总展示，不要合并成一个笼统状态。每个平台各自一块，包含：
   - 查询条件回显（traceId、date~endDate、实际命中的是否是放宽后的范围）
   - 总条数、是否 `complete`、是否 `truncated`
   - 按 `level` 分布、按 `service` 分布
   - 最早/最晚 `time`
   直接展示给用户，不要把上千条原始记录整段贴进对话。某个平台出现非 `no_logs` 的异常状态（`query_error`/`auth_required`/`wrong_origin` 等）时，要在该平台的汇总块里如实写清楚，不能被另一个平台的成功结果盖过或省略。
5. **落盘**：每个查询到的平台各自落盘一个 JSON 文件，写入项目根目录下 `./log-search-output/<slug>_<platform>_<timestamp>.json`（`slug` 由 traceId 或日期范围拼出，`platform` 是 `baize` 或 `eduaiplat`，避免同一 traceId+日期下两个平台的文件互相覆盖），并把两个文件路径都告诉用户。归一化字段结构见 `references/normalized-log-format.md`（白泽）和 `retrievers/eduaiplat-retriever.md`（eduaiplat）。

## 规则

- **不猜**：traceId、日期、字段名都不猜。用户没给的条件就是没有，不要脑补默认值（缺 traceId 或日期都要问用户；不要因为"看起来像今天"就默认今天）。日期范围的±1天兜底放宽（见流程第3步）是查询策略，不是猜输入——放宽前后都要如实告知用户实际查询的是哪个范围。**平台判断也不猜**：用户没指定平台不代表只查一个，默认两个都查；只有用户明确说了只查某一个平台，才不查另一个。
- **`no_logs` 才代表真的没有数据**。`trace_id_required` / `query_error` / `auth_required` / `cache_miss` / 运行时缺失都不等于无日志，出现这些状态要如实告诉用户发生了什么，不能说成"没查到"。
- **完整性靠读到 `complete: true`**，中途因为 `truncated`（超 1000 条）或错误停下时，只能说"基于部分日志"，并告诉用户如何缩小范围（缩短日期范围）后再问是否继续。
- **登录、验证码、多因素认证均由用户在浏览器里手动完成**，不代填凭证。
- 这个 skill 只读日志、只落盘一个新文件，不修改任何页面状态、不发通知、不回写任何系统。
