# 白泽日志查询协议

先按 `references/session-auth.md` 确认预注入运行时，再进入 `references/environment.md` 中的白泽看板，让页面至少发出一次 `/api/v1/shares/execute` 请求。

## 查询

把以下短函数传给 `browser_evaluate`，将参数替换为本次 `queryPlan.pairs` 中的值：

```javascript
() => globalThis.__tpdLogSkill.queryBaize({
  traceId: "tencentyun@...",
  date: "YYYY-MM-DD",
  endDate: "YYYY-MM-DD",
  pageSize: 1000
})
```

查询必须覆盖单个自然日，`endDate` 与 `date` 相同。成功时只返回 manifest，完整记录保存在当前页面：

```javascript
{
  status: "success",
  queryId: "baize-1",
  summary: {
    cachedRecords: 42,
    serializedChars: 123456,
    byLevel: { info: 40, error: 2 },
    byService: { "service-a": 42 }
  },
  pagination: { total: 42, currentPage: 1, pageCount: 1, complete: true },
  chunking: { cursor: 0, complete: false, defaultMaxChars: 40000 }
}
```

`truncated` 或中途 `query_error` 可能也带 `queryId`，表示只缓存了部分记录；这些记录只能用于“基于部分日志”的报告。

## 分块读取

从 cursor 0 开始，把以下短函数传给 `browser_evaluate`：

```javascript
() => globalThis.__tpdLogSkill.readBaizeChunk({
  queryId: "baize-1",
  cursor: 0,
  maxChars: 40000
})
```

返回：

```javascript
{
  status: "success",
  queryId: "baize-1",
  cursor: 0,
  nextCursor: 12,
  complete: false,
  returnedChars: 39800,
  oversizedRecord: false,
  records: [ /* 归一化记录 */ ]
}
```

始终把上一次的 `nextCursor` 作为下一次 cursor，直到 `complete: true`。`maxChars` 允许 256–100000；单条记录超过预算时会单独返回并标记 `oversizedRecord: true`。

## 恢复

- `cache_miss`：页面已重载或 queryId 失效；重新查询并从新 queryId 的 cursor 0 开始。
- `auth_required`：由用户重新登录或重新进入看板，再执行查询。
- `wrong_origin`：导航到返回值要求的 TPD 或白泽域名。
- `globalThis.__tpdLogSkill` 不存在：停止并检查 `.mcp.json` 的 `--init-script`，重启 MCP/Claude Code。

## 页面读取降级

只有接口无法使用时，才通过 MCP 填写条件并触发页面查询，然后调用：

```javascript
() => globalThis.__tpdLogSkill.readBaizePage()
```

该方法只读取当前页。翻页使用 MCP 真实点击，每页重新读取，并按 `references/log-retrieval.md` 证明完整性。
