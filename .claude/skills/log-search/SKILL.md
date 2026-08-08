---
name: log-search
description: 大数据平台通用日志检索skill。给定 traceId 加日期/日期范围，直接到日志平台查询原始日志，不依赖工单、不做根因分析、不回写。已接入白泽（baize.changyan.com）和AI运营管理平台日志查询（admin-assistant.eduaiplat.com，实际发请求域名 admin.eduaiplat.com）两个平台，用户没指定平台时默认两个都查，也可以让用户指定只查其中一个。用于"帮我查一下这个 traceId 的日志""8月6号到8号这个 traceId 的白泽日志""这个 traceId 在AI运营管理平台上的日志"等直接查日志请求。traceId 是必填条件，没有 traceId 时会先提醒用户补充，不会不带 traceId 查询。
---

# log-search

大数据平台通用日志检索 skill：只做一件事，把 `traceId` + 日期条件，翻译成对日志平台的查询，返回汇总统计，并把完整记录落盘成 JSON 文件。不提取工单、不判断根因、不做任何写操作。

当前接入两个平台：
- **白泽**（`baize.changyan.com`），协议见 `retrievers/baize-retriever.md`。
- **AI运营管理平台**（外层页面 `admin-assistant.eduaiplat.com`，实际发请求/存登录态的是 iframe 内的 `admin.eduaiplat.com`），协议见 `retrievers/eduaiplat-retriever.md`。

用户没指定平台时，默认两个都查；用户明确说"只查白泽"或"只查AI运营管理平台"时，只查那一个。以后要接入别的平台时再补 `retrievers/` 下的对应协议文件，这一版不预先设计抽象接口。

## 流程

1. **会话接管**：白泽和 AI运营管理平台现在走两套不同的默认路径，不要一律先开浏览器。
   - **白泽**：默认路径是直连接口（见 `retrievers/baize-retriever.md` 主路径），**不需要打开浏览器、不需要标签页**，直接跑 CLI 脚本即可。只有直连返回 `auth_required` 或反复 `query_error` 时，才按该文档的"兜底路径"临时开一个标签页、导航到 `https://baize.changyan.com/shareDashboard/d84da9ecd5d04d7cb1406c1ac79a4105?type=NONE` 确认分享链接是否还有效。
   - **AI运营管理平台**：仍然需要走浏览器。确认 `mcp__playwright__browser_*` 工具可用（会话会保留登录态，第一次需要手动登录）；用 `browser_tabs`（action: list）看现有标签，不存在就新建，导航到 AI运营管理平台日志查询深链，确认外层域名是 `admin-assistant.eduaiplat.com`、页面里能定位到 iframe 且 iframe 内域名是 `admin.eduaiplat.com`，并拿到 iframe 内部一个元素的 ref（后续查询要用它做 `browser_evaluate` 的 `target`）。
   - 只查用户指定的单一平台时，只用得着那一个平台对应的接管步骤，另一个平台的可以跳过。
   - 细节见 `references/session-auth.md`。
2. **解析查询条件**：
   - `traceId`：**必填**。用户没给 traceId 就不查询，直接提醒用户补充 traceId 后再继续——不猜、不代查、不按纯日期范围扫全部日志。
   - `date`：必填，`YYYY-MM-DD`。
   - `endDate`：可选，缺省等于 `date`；用户给了范围（如"8月6号到8号"）就分别取起止日期。
   - 缺日期时直接问用户,不要瞎猜或默认今天。
   - `平台`：用户没指定平台时，默认白泽 + AI运营管理平台两个都查；用户明确说"只查白泽"或"只查AI运营管理平台"时，只查那一个。不要因为用户只说了 traceId+日期就擅自只查一个平台。
3. **查询**：按目标平台各自的协议文档执行，两个平台相互独立，一个平台出问题不影响另一个平台继续查询和汇总。
   - **白泽**：按 `retrievers/baize-retriever.md` 主路径，直接跑 `node .claude/skills/log-search/scripts/baize-direct-query.cjs`，一次调用内部完成查询 + 落盘，stdout 直接是汇总结果，不需要分块读取、不需要额外 Write 落盘。只有该脚本返回 `auth_required`/反复 `query_error` 时才切到文档里的浏览器兜底路径（这时才需要分块读取逻辑）。
   - **AI运营管理平台**：按 `retrievers/eduaiplat-retriever.md`。一次 `browser_evaluate`（`target` 指向 iframe 内部元素）内部就做完"搜索 + 逐个对话取详情"，直接返回完整记录数组，不需要分块读取。
   - **时间窗口扩展**：两个平台各自独立套用同一条规则——实际发向平台的查询范围是 `(date - 1天)` ~ `(endDate + 1天)`（共 3 天窗口），一次查完，不分两步。查到记录后，在该平台的汇总里说明"已检索 X~Y（±1天扩展）范围内的日志"；未查到记录时，如实告诉用户在这个扩展范围内没有数据。**白泽主路径（`baize-direct-query.cjs`）已经把这层扩展做进脚本内部**——直接传用户给的原始 `--date`/`--end-date`，脚本自动转成扩展范围再查询，返回里的 `queriedRange` 就是实际查询范围；其余情况（AI运营管理平台、白泽浏览器兜底路径）仍由调用方自己算好扩展后的日期再传参。
   - 完整性规则、状态含义见各自的协议文档。
4. **汇总展示**：按平台分别汇总展示，不要合并成一个笼统状态。每个平台各自一块，包含：
   - 查询条件回显（traceId、date~endDate、实际命中的是否是放宽后的范围）
   - 总条数、是否 `complete`、是否 `truncated`
   - 按 `level` 分布、按 `service` 分布
   - 最早/最晚 `time`
   直接展示给用户，不要把上千条原始记录整段贴进对话。某个平台出现非 `no_logs` 的异常状态（`query_error`/`auth_required`/`wrong_origin` 等）时，要在该平台的汇总块里如实写清楚，不能被另一个平台的成功结果盖过或省略。
5. **落盘**：每个查询到的平台各自落盘一个 JSON 文件，写入项目根目录下 `./log-search-output/<slug>_<platform>_<timestamp>.json`（`slug` 由 traceId 或日期范围拼出，`platform` 是 `baize` 或 `eduaiplat`，避免同一 traceId+日期下两个平台的文件互相覆盖），并把两个文件路径都告诉用户。归一化字段结构见 `references/normalized-log-format.md`（白泽）和 `retrievers/eduaiplat-retriever.md`（AI运营管理平台）。
   - **白泽走主路径（`baize-direct-query.cjs`）时这一步已经由脚本自己做完了**——直接把 stdout 里的 `outputFile` 路径告诉用户即可，不需要再额外调 Write 工具落盘一次。只有白泽走浏览器兜底路径、或 AI运营管理平台，才需要按上面的规则手动用 Write 工具落盘。

## 规则

- **不猜**：traceId、日期、字段名都不猜。用户没给的条件就是没有，不要脑补默认值（缺 traceId 或日期都要问用户；不要因为"看起来像今天"就默认今天）。日期范围的±1天兜底放宽（见流程第3步）是查询策略，不是猜输入——放宽前后都要如实告知用户实际查询的是哪个范围。**平台判断也不猜**：用户没指定平台不代表只查一个，默认两个都查；只有用户明确说了只查某一个平台，才不查另一个。
- **`no_logs` 才代表真的没有数据**。`trace_id_required` / `query_error` / `auth_required` / `cache_miss` / 运行时缺失都不等于无日志，出现这些状态要如实告诉用户发生了什么，不能说成"没查到"。
- **完整性靠读到 `complete: true`**，中途因为 `truncated`（超 1000 条）或错误停下时，只能说"基于部分日志"，并告诉用户如何缩小范围（缩短日期范围）后再问是否继续。
- **登录、验证码、多因素认证均由用户在浏览器里手动完成**，不代填凭证。
- 这个 skill 只读日志、只落盘一个新文件，不修改任何页面状态、不发通知、不回写任何系统。
