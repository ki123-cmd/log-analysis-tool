# eduaiplat 日志查询协议

不使用 `--init-script` 预注入，也不依赖任何持久化的浏览器运行时状态。每次查询都直接把一段完整的查询函数源码作为 `browser_evaluate` 的 `function` 参数传入执行——与白泽的做法一致，但这个平台的详情接口本身返回的就是体量很小的完整嵌套 JSON（不是白泽那种上千行打平的表格），所以**不需要**白泽那一套 `queryId`/分块读取协议：一次调用内部做完"搜索 + 逐个对话取详情"，直接把完整记录数组一起带回来。

## 关键：必须在 iframe 内部执行

这个平台的日志查询表单是通过 iframe 嵌进来的，外层页面域名是 `admin-assistant.eduaiplat.com`，真正发请求、存登录态 token 的是 iframe 自己的域名 `admin.eduaiplat.com`——两者是跨域关系，**不能**从外层页面用 `document.querySelector('iframe').contentWindow` 去访问 iframe 内部（会被浏览器同源策略挡掉）。

正确做法：`browser_evaluate` 的 `target` 传一个**位于 iframe 内部**的元素 ref（例如 traceId 输入框），Playwright 会自动在该元素所属 frame 的执行上下文里跑这段函数，这样才能读到 iframe 自己 `localStorage` 里的登录态 token，也才能通过查询函数内部的 host 校验。传给外层页面的元素会直接返回 `wrong_origin`。

## 查询

1. 用 CLI 生成查询函数源码：

   ```bash
   node .claude/skills/log-search/scripts/eduaiplat-browser-evaluate.cjs --emit query \
     --trace <traceId> --date <YYYY-MM-DD> [--end-date <YYYY-MM-DD>] \
     [--request-id <requestId>] [--device-id <deviceId>] [--page-size <1-200>]
   ```

   - `--trace` 必填；SKILL.md 流程里没有拿到 traceId 就不应该走到这一步。
   - `--date` 必填；不传 `--end-date` 时默认等于 `--date`。
   - `--request-id`/`--device-id` 可选，对应页面表单里的同名过滤条件，一般不需要。
   - 如果本次会话里已经确认过模板没有变化，可以直接照抄上一次的输出结果、只替换末尾的查询参数 JSON，跳过重新起一次 node 进程；拿不准模板是否变过时，仍然老老实实跑一次 CLI。

2. 把源码字符串原样传给 `browser_evaluate` 的 `function` 参数，`target` 指向 iframe 内部的一个元素（比如 traceId 输入框）。返回值形状：

   ```javascript
   {
     status: "success",
     summary: {
       cachedRecords: 2,
       serializedChars: 3427,
       byLevel: { info: 2 },
       byService: { "skylab-front": 2 },
       timeRange: { earliest: "2026-08-06T12:24:00.604Z", latest: "2026-08-06T12:24:00.762Z" }
     },
     pagination: { total: 1, currentPage: 1, pageCount: 1, complete: true },
     records: [ /* 归一化记录，见 references/normalized-log-format.md */ ]
   }
   ```

   - `records` 是一次性返回的完整数组，不需要再单独读取分块。
   - `pagination.total` 是"搜索"接口匹配到的**对话（dialog）数**，不是最终 `records` 条数——同一个 traceId 通常对应 1 个 dialog、内含若干条 request/response 记录（这条示例 traceId 是 1 个 dialog、2 条记录）。
   - 每条记录的 `requestSource` 字段来自搜索接口返回的 `searchRow.solution`（如 `"pl"`、`"corr"`、`"fx"`、`"oe"` 等），对应页面"请求来源"列的原始编码值。这个字段已落库，可供后续路由判断使用（比如在 `unified-log-search` 里根据此字段映射到团队专属 skill）。

## 状态

- `success`：查询完成，`records` 是完整结果。
- `no_logs`：查询成功且明确无数据（搜索接口 `pagination.total === 0`）。
- `trace_id_required`：没有传 traceId，查询直接被运行时拒绝，没有发出任何网络请求。SKILL.md 流程正常不会走到这个状态。
- `query_error`：参数错误、接口返回非 200 code、或响应解析失败。
- `auth_required`：iframe 的 `localStorage` 里读不到 `token`（通常是没有先登录，或登录态过期——这个平台的 token 是有效期约 2 小时的 JWT，过期后 API 会返回 401/403，同样归为这个状态），也可能是 API 返回了 401/403。
- `wrong_origin`：`browser_evaluate` 是对着外层页面（`admin-assistant.eduaiplat.com`）跑的，不是 iframe 内部——检查传入的元素 ref 是否真的在 iframe 里。
- `truncated`：匹配到的对话数超过 `--page-size`（默认 50，上限 200），或聚合后的记录总数超过内部上限（500 条）——这两种情况都只返回部分结果，需要提醒用户缩小日期范围或补充 `requestId`/`deviceId` 缩小匹配范围后再问是否继续。
- 运行时缺失：`browser_evaluate` 报错说明当前页面执行环境异常，检查是否仍然停留在这个日志查询页面（页面偶尔会在导航/刷新后跳回控制台首页 `#/control-board`，需要重新导航到带 `routePermission=log-query` 的完整 URL）。

只有 `no_logs` 代表"确实没有查询结果"；其余状态都不能当作无日志处理。

### 时间窗口扩展（±1天）

直接用扩展后的范围查询：`date` 设为 `date - 1天`，`endDate` 设为 `endDate + 1天`（共 3 天窗口），一次查完。逻辑与白泽（`retrievers/baize-retriever.md`）一致。

- 查到记录时，汇总里说明"已检索 X~Y（±1天扩展）范围内的日志"。
- 未查到记录（`no_logs`）时，如实告诉用户在这个扩展范围内没有数据。
- `truncated`/`query_error`/`auth_required`/`trace_id_required` 等状态按各自规则处理。

## 落盘

把 `records` 数组连同查询条件、`summary` 一起用 Write 工具写入项目根目录下 `./log-search-output/<slug>_eduaiplat_<timestamp>.json`（`_eduaiplat` 后缀用于和白泽的落盘文件区分，避免同一 traceId+日期下互相覆盖），内容为 `{ query: {...本次查询条件...}, summary: {...}, records: [...] }`。文件路径回显给用户。
