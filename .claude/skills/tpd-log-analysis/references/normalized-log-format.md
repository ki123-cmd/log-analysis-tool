# 归一化日志格式

接口查询与页面读取共用以下记录格式，按字段名映射，不依赖列顺序：

```javascript
{
  time: "YYYY-MM-DD HH:mm:ss.SSS",
  level: "info" | "error",
  service: "服务名称或 unknown",
  logDetail: "完整 log_detail",
  responseBody: "完整 response_body",
  errorInfo: "完整 errorInfo",
  requestUrl: "完整请求 URL",
  traceId: "...",
  statusCode: "...",
  executionResult: "...",
  durationMs: "...",
  raw: { "...": "未提升到顶层的独有字段" },
  source: { page: 1, row: 1 }
}
```

- `状态码=1` 且 `执行结果=成功` 映射为 `info`，其余映射为 `error`。
- `raw` 不重复顶层字段，避免相同正文序列化两次。
- 缺少字段时使用空字符串；服务名缺少时使用 `unknown`。
- 页面时间为人读格式时原样保留。
- Unix 时间戳转换必须显式指定秒或毫秒，按 `Asia/Shanghai` 格式化。
- 页码和行号用于报告引用与复查。
