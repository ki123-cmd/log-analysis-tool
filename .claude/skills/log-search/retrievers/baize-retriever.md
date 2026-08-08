# 白泽日志查询协议

## 主路径：直连接口（不经过浏览器）

已实测验证：这个 shareDashboard（`d84da9ecd5d04d7cb1406c1ac79a4105`）的 `authenticationMode` 是 `"NONE"`——公开免登录分享，`/api/v1/shares/{id}/viz` 不需要任何 Cookie/登录态就能拿到 `executeToken`。因此白泽查询**不需要打开浏览器、不需要 Playwright 会话**，直接跑一个 Node 脚本即可，两次 HTTP 调用（mint token → query）全部在脚本内部完成。

踩过的坑：不要用 `curl.exe` 测试或替代这个脚本——这台机器上 `curl.exe` 会被本地环境变量里配置的代理（`https_proxy=http://127.0.0.1:xxxx`）卡到 TLS 握手失败/超时；Node 内置 `fetch` 默认不读那个代理环境变量，直连即可成功（已用 PowerShell `Invoke-WebRequest` 和 Node `fetch` 分别验证过）。脚本内部固定用 Node 原生 `fetch`，不需要额外配置。

### 查询

```bash
node .claude/skills/log-search/scripts/baize-direct-query.cjs \
  --trace <traceId> --date <YYYY-MM-DD> [--end-date <YYYY-MM-DD>] \
  [--page-size <1-1000>] [--out-dir <dir，默认 ./log-search-output>]
```

- `--trace` 必填；SKILL.md 流程里没有拿到 traceId 就不应该走到这一步。CLI 本身也会拒绝缺 `--trace`/`--date` 或格式不对的调用（exit code 2），这是运行时的兜底校验，不是唯一防线。
- `--date` 必填；不传 `--end-date` 时默认等于 `--date`。
- 脚本内部会先调 `viz` 接口现铸一个 `executeToken`（不缓存、不复用，每次查询都重新铸——这一步很便宜，没必要省），再用这个 token 分页拉取全部记录（跟浏览器方式一样，单次查询上限 1000 条）。
- **±1天扩展窗口已经内置在脚本里，调用方不需要自己算**：传入的 `--date`/`--end-date` 就是原始查询日期，脚本内部会自动转成 `(date-1天)`~`(endDate+1天)` 的实际查询范围再发请求，一次查完，不需要先查原始范围再决定要不要放宽。输出里的 `queriedRange` 字段就是实际发给白泽接口的范围，`query` 字段保留调用方传入的原始日期——汇总时用 `queriedRange` 告诉用户"已检索 X~Y（±1天扩展）范围内的日志"。
- **查完直接落盘**：脚本内部会把完整记录写入 `<out-dir>/<slug>_baize_<timestamp>.json`（`slug` 由 traceId+日期拼出），不需要再单独用 Write 工具落盘一次——这是跟浏览器路径最大的流程差异，SKILL.md 第 5 步"落盘"对白泽这条路径可以跳过，直接引用脚本输出的 `outputFile` 路径。
- stdout 输出一段 JSON（无需分块读取，脚本已经把落盘和摘要都做完了）：

  ```json
  {
    "status": "success",
    "query": { "traceId": "...", "date": "2026-08-08", "endDate": "2026-08-08" },
    "summary": {
      "cachedRecords": 3,
      "byLevel": { "info": 3 },
      "byService": { "svc-a": 3 },
      "timeRange": { "earliest": "...", "latest": "..." }
    },
    "pagination": { "total": 3, "currentPage": 2, "pageCount": 2, "complete": true },
    "outputFile": "log-search-output/xxx_baize_2026-08-08T....json"
  }
  ```

  - `outputFile` 只在确实查到记录（`summary.cachedRecords > 0`）时才会出现；`trace_id_required`/`no_logs`/`query_error`/`auth_required` 都不会写文件。
  - 归一化记录字段结构见 `references/normalized-log-format.md`，跟浏览器方式完全一致（复用的同一份 `normalizeBaizeRecord`）。

### 状态

- `success`：查询完成，`outputFile` 已落盘完整记录。
- `no_logs`：查询成功且明确无数据（`pagination.total === 0`）。
- `trace_id_required`：没有传 `--trace`，请求直接被拒绝，没有发出任何网络请求。
- `query_error`：mint token 或查询请求失败（网络错误、接口错误、响应解析失败）。
- `auth_required`：`viz` 接口返回的 `executeToken` 里找不到对应 view（`fb796d9c69e4434a98f1e8a6ee303c1b`）的 token，通常意味着这个分享链接被收回或重新配置了——**这种情况下切到下面的"兜底路径"**，先用浏览器实测一遍这个分享是不是真的失效了，而不是直接告诉用户查不到。
- `truncated`：结果超过 1000 条上限，只落盘了部分记录（`outputFile` 仍会写入这部分），需要提醒用户缩小日期范围。

只有 `no_logs` 代表"确实没有查询结果"；其余状态都不能当作无日志处理。

### 时间窗口扩展（±1天）

已经是脚本的固定行为（见上面"±1天扩展窗口已经内置在脚本里"那条），调用方直接传原始 `--date`/`--end-date` 即可，不需要自己算好偏移量再传参、也不需要先查原始范围看要不要放宽。

- 查到记录时，用返回的 `queriedRange` 在汇总里说明"已检索 X~Y（±1天扩展）范围内的日志"。
- `no_logs` 时，如实告诉用户在这个扩展范围内没有数据。

---

## 兜底路径：浏览器方式

**仅在直连接口返回 `auth_required`（怀疑分享链接失效/权限变化）或反复 `query_error`（怀疑网络层出问题，比如这台机器换了环境、直连接口真的不通了）时才使用**——不要因为"想更保险"就默认两条路径都跑一遍，两次查询容易让统计口径对不上。

用 `mcp__playwright__browser_evaluate`。浏览器会话会保留登录态（Cookie、LocalStorage），第一次需要手动登录，后续查询可复用登录态（见 `references/session-auth.md`）。也不用 `--init-script` 预注入运行时——每次查询都直接把一段完整的查询函数源码作为 `browser_evaluate` 的 `function` 参数传入执行。

**查询和读第一批记录合并成一次调用**：这段源码在页面里查完之后，只要查到了记录就会顺带读一次 chunk 0 一起返回（`firstChunk` 字段），不需要像"查询—再单独读一次 chunk"那样发两次 `browser_evaluate`。多数查询结果不超过一个 chunk（默认 40000 字符），这一次调用就能拿到全部记录；只有 `firstChunk.complete === false`（或压根没有 `firstChunk`，见下）时才需要再额外读后续 chunk。

### 查询

1. 先用 `browser_navigate` 到 `https://baize.changyan.com/shareDashboard/d84da9ecd5d04d7cb1406c1ac79a4105?type=NONE`，确认落地域名是 `baize.changyan.com`（细节见 `references/session-auth.md`）。如果这一步也跳到了登录/SSO 页面，说明分享链接真的失效了，直接停下报告给用户，不代填凭证。

2. 用 CLI 生成查询函数源码（把 `queryPlan` 里的条件代入），这一步只是把固定模板里的四个变量位置替换成具体参数，模板本身不会变：

   ```bash
   node .claude/skills/log-search/scripts/browser-evaluate.cjs --emit query \
     --trace <traceId> --date <YYYY-MM-DD> [--end-date <YYYY-MM-DD>] \
     [--page-size <1-1000>] [--chunk-max-chars <256-100000，默认 40000>]
   ```

   - `--trace` 必填；`--date` 必填，不传 `--end-date` 时默认等于 `--date`。
   - CLI 会校验日期格式与 `endDate >= date`，格式不对会直接报错退出（exit code 2）。
   - 如果本次会话里已经确认过模板没有变化，可以直接照抄上一次的输出结果、只替换末尾的查询参数 JSON，跳过重新起一次 node 进程；拿不准模板是否变过时，仍然老老实实跑一次 CLI。

3. 把源码字符串原样传给 `browser_evaluate` 的 `function` 参数执行。返回值形状：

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

### 状态

- `success`：查询完成，完整记录已缓存在页面内存里。
- `no_logs`：查询成功且明确无数据（`pageInfo.total === 0`）。
- `trace_id_required`：没有传 traceId，查询直接被运行时拒绝，没有发出任何网络请求。
- `query_error`：参数错误、接口错误或响应解析失败。
- `auth_required`：页面里找不到 `executeToken`（通常是没有先导航到白泽看板，或分享链接确实失效了——如果直连路径也是 `auth_required`，这里再复现一次就能确认是分享链接的问题，而不是某条路径本身的 bug）。
- `wrong_origin`：当前页面不是 `baize.changyan.com`（只有走 `installBrowserRuntime` 包装时才会出现这个状态；直接用本文件的 query/chunk 源码时不做这层检查，因为不在正确页面上通常会先表现为 `auth_required`）。
- `truncated`：结果超过 1000 条上限，只缓存了部分记录。
- 运行时缺失：`browser_evaluate` 报错说明当前页面执行环境异常，检查是否仍在白泽域名下，必要时重新走一次 `references/session-auth.md` 的导航步骤。

只有 `no_logs` 代表"确实没有查询结果"；其余状态都不能当作无日志处理。

### 时间窗口扩展（±1天）

直接用扩展后的范围查询：`--date` 设为 `date - 1天`，`--end-date` 设为 `endDate + 1天`（共 3 天窗口），一次查完。

- 查到记录时，汇总里说明"已检索 X~Y（±1天扩展）范围内的日志"。
- 未查到记录（`no_logs`）时，如实告诉用户在这个扩展范围内没有数据。
- `truncated`/`query_error`/`auth_required`/`trace_id_required` 等状态按各自规则处理。

### 后续分块读取

只有 `firstChunk.complete === false` 时才需要这一步——用上一次返回的 `firstChunk.nextCursor` 作为下一次的 `--cursor`，继续用 CLI 生成分块读取函数：

```bash
node .claude/skills/log-search/scripts/browser-evaluate.cjs --emit chunk \
  --query-id <queryId> --cursor <nextCursor> [--max-chars <256-100000>]
```

把输出的源码传给 `browser_evaluate` 执行，返回值形状与 `firstChunk` 一致。持续把上一次的 `nextCursor` 作为下一次的 `--cursor`，直到 `complete: true` 才能声称记录已读全。

- 单条记录超过 `maxChars` 预算时会单独返回并标记 `oversizedRecord: true`，不得因超预算而丢弃。
- `not_installed`：页面在查询和后续分块读取之间被刷新/跳转，导致 `window.__logSearchQuery` 丢失。这种情况下重新执行一次"查询"步骤（会重新生成 queryId 和新的 `firstChunk`），再从新的 `nextCursor` 继续。

### 落盘

收集完 `firstChunk`（以及可能的后续 chunk）拼出完整记录数组后，用 Write 工具写入项目根目录下 `./log-search-output/<slug>_baize_<timestamp>.json`，内容为 `{ query: {...本次查询条件...}, summary: {...}, records: [...] }`。文件路径回显给用户。
