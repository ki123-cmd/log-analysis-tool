# 白泽日志查询协议

用 `mcp__playwright-isolated__browser_evaluate`。这个 server 是独立配置（`.mcp.json` 里的 `playwright-isolated` 条目：`--isolated`），每次都是全新的、内存态的隔离浏览器上下文——不落盘、不预置任何登录态文件，靠这台机器的静默认证自动登录（见 `references/session-auth.md`）。也不用 `--init-script` 预注入运行时——每次查询都直接把一段完整的查询函数源码作为 `browser_evaluate` 的 `function` 参数传入执行。

**查询和读第一批记录合并成一次调用**：这段源码在页面里查完之后，只要查到了记录就会顺带读一次 chunk 0 一起返回（`firstChunk` 字段），不需要像"查询—再单独读一次 chunk"那样发两次 `browser_evaluate`。多数查询结果不超过一个 chunk（默认 40000 字符），这一次调用就能拿到全部记录；只有 `firstChunk.complete === false`（或压根没有 `firstChunk`，见下）时才需要再额外读后续 chunk。

## 查询

1. 用 CLI 生成查询函数源码（把 `queryPlan` 里的条件代入），这一步只是把固定模板里的四个变量位置替换成具体参数，模板本身不会变：

   ```bash
   node .claude/skills/log-search/scripts/browser-evaluate.cjs --emit query \
     --trace <traceId> --date <YYYY-MM-DD> [--end-date <YYYY-MM-DD>] \
     [--page-size <1-1000>] [--chunk-max-chars <256-100000，默认 40000>]
   ```

   - `--trace` 必填；SKILL.md 流程里没有拿到 traceId 就不应该走到这一步（应该先问用户要 traceId）。CLI 本身也会拒绝缺 `--trace` 的调用（exit code 2），这是运行时的兜底校验，不是唯一防线。
   - `--date` 必填；不传 `--end-date` 时默认等于 `--date`（单日查询）。
   - CLI 会校验日期格式与 `endDate >= date`，格式不对会直接报错退出（exit code 2），不会生成错误的查询函数。
   - 如果本次会话里已经确认过模板没有变化（比如刚跑过一次这条 CLI 命令），可以直接照抄上一次的输出结果、只替换末尾的查询参数 JSON，跳过重新起一次 node 进程；模板本身不依赖运行时状态，纯字符串替换是安全的。拿不准模板是否变过时，仍然老老实实跑一次 CLI，不要凭记忆默写这段源码。

2. 把源码字符串原样传给 `browser_evaluate` 的 `function` 参数执行。返回值形状：

   ```javascript
   {
     status: "success",
     queryId: "logsearch-1",
     summary: {
       cachedRecords: 42,
       serializedChars: 123456,
       byLevel: { info: 40, error: 2 },
       byService: { "service-a": 42 },
       timeRange: { earliest: "...", latest: "..." }
     },
     pagination: { total: 42, currentPage: 1, pageCount: 1, complete: true },
     chunking: { cursor: 0, complete: false, defaultMaxChars: 40000 },
     firstChunk: {
       status: "success",
       queryId: "logsearch-1",
       cursor: 0,
       nextCursor: 30,
       complete: false,
       returnedChars: 39800,
       oversizedRecord: false,
       records: [ /* 归一化记录，见 references/normalized-log-format.md */ ]
     }
   }
   ```

   - `firstChunk` 只在确实查到记录（`summary.cachedRecords > 0`）时才会出现；`trace_id_required`/`no_logs`/`query_error`/`auth_required`/`wrong_origin` 都不会带 `firstChunk`。
   - `firstChunk.complete === true` 时，`firstChunk.records` 就是这次查询的全部记录，不需要再读后续 chunk。
   - `truncated` 状态也会带 `queryId` 和 `firstChunk`（只覆盖前 1000 条缓存里的第一批），代表这次查询范围太宽（日期跨度太大），需要暂停并询问用户如何缩小范围，不能当作完整结果处理。

## 状态

- `success`：查询完成，完整记录已缓存在页面内存里。
- `no_logs`：查询成功且明确无数据（`pageInfo.total === 0`）。
- `trace_id_required`：没有传 traceId，查询直接被运行时拒绝，没有发出任何网络请求。SKILL.md 流程正常不会走到这个状态（应该在生成查询源码之前就先跟用户要 traceId），出现时说明流程哪里漏了这一步。
- `query_error`：参数错误、接口错误或响应解析失败。
- `auth_required`：页面里找不到 `executeToken`（通常是没有先导航到白泽看板，或登录态失效）。
- `wrong_origin`：当前页面不是 `baize.changyan.com`（只有走 `installBrowserRuntime` 包装时才会出现这个状态；直接用本文件的 query/chunk 源码时不做这层检查，因为不在正确页面上通常会先表现为 `auth_required`）。
- `truncated`：结果超过 1000 条上限，只缓存了部分记录。
- 运行时缺失：`browser_evaluate` 报错说明当前页面执行环境异常，检查是否仍在白泽域名下，必要时重新走一次 `references/session-auth.md` 的导航步骤。

只有 `no_logs` 代表"确实没有查询结果"；其余状态都不能当作无日志处理。

### 时间窗口兜底（±1天）

`no_logs` 且这次查询用的还是用户给的原始 `date`~`endDate`（不是已经放宽过一次的范围）时，自动放宽范围再查一次：`--date` 改成原 `date` 减一天，`--end-date` 改成原 `endDate` 加一天，重新走一次上面的"查询"步骤（重新跑 CLI 生成新的查询函数源码、重新调用 `browser_evaluate`，会拿到新的 `queryId`）。

- 这次放宽**只做一轮**，放宽后若仍是 `no_logs`，不再继续扩大范围，直接告诉用户原始范围和放宽后的范围都没有数据。
- 放宽后如果查到了记录，汇总时必须注明"实际命中的是放宽后的 X~Y 范围"，不能让用户误以为原始日期范围内有数据。
- `no_logs` 以外的状态（`truncated`/`query_error`/`auth_required`/`trace_id_required` 等）不触发这个兜底，按各自状态的规则处理。

## 后续分块读取

只有 `firstChunk.complete === false` 时才需要这一步——用上一次返回的 `firstChunk.nextCursor` 作为下一次的 `--cursor`，继续用 CLI 生成分块读取函数：

```bash
node .claude/skills/log-search/scripts/browser-evaluate.cjs --emit chunk \
  --query-id <queryId> --cursor <nextCursor> [--max-chars <256-100000>]
```

把输出的源码传给 `browser_evaluate` 执行，返回值形状与 `firstChunk` 一致。持续把上一次的 `nextCursor` 作为下一次的 `--cursor`，直到 `complete: true` 才能声称记录已读全。

- 单条记录超过 `maxChars` 预算时会单独返回并标记 `oversizedRecord: true`，不得因超预算而丢弃。
- `not_installed`：页面在查询和后续分块读取之间被刷新/跳转，导致 `window.__logSearchQuery` 丢失。这种情况下重新执行一次"查询"步骤（会重新生成 queryId 和新的 `firstChunk`），再从新的 `nextCursor` 继续。

## 落盘

收集完 `firstChunk`（以及可能的后续 chunk）拼出完整记录数组后，用 Write 工具写入项目根目录下 `./log-search-output/<slug>_baize_<timestamp>.json`（`_baize` 后缀用于和 eduaiplat 的落盘文件区分，避免同一 traceId+日期下互相覆盖），内容为 `{ query: {...本次查询条件...}, summary: {...}, records: [...] }`。文件路径回显给用户。
