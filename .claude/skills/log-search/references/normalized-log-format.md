# 归一化日志格式

本文档只描述**白泽**的归一化字段结构（打平的表格行）。eduaiplat 大模型应用开发平台是嵌套 JSON 结构，字段定义不在此重复，见 `retrievers/eduaiplat-retriever.md` 及 `scripts/eduaiplat-browser-evaluate.cjs` 里的 `normalizeEduaiplatRecord`。

`retrievers/baize-retriever.md` 里查询与分块读取返回的每条记录都是这个结构：

```javascript
{
  time: "YYYY-MM-DD HH:mm:ss.SSS",
  level: "info" | "error",
  service: "服务名称或 unknown",
  logDetail: "完整 log_detail（已做 JWT 脱敏）",
  responseBody: "完整 response_body（已剥离 OCR 坐标字段）",
  errorInfo: "完整 errorInfo",
  requestUrl: "完整请求 URL",
  traceId: "...",
  statusCode: "...",
  executionResult: "...",
  durationMs: "...",
  raw: { "...": "未提升到顶层的页面独有字段" },
  source: { page: 1, row: 1 }
}
```

- `状态码=1` 且 `执行结果=成功` 映射为 `level: "info"`，其余映射为 `level: "error"`。
- `logDetail` 里形如 JWT 的片段（`eyJ...`）会被替换成 `[REDACTED_JWT]`，落盘文件不会裸露 token。
- `responseBody` 如果是合法 JSON，会剥离其中的 `coord`/`coords_center` 字段（OCR 坐标数据体积大且通常与排障无关）；不是 JSON 就原样保留。
- `raw` 不重复已提升到顶层的字段，避免同一段内容被序列化两次；缺失字段用空字符串。
- 页面时间原样保留（人读格式，含毫秒时不额外转换）。
- `source.page`/`source.row` 用于引用与复查，对应白泽分页里的第几页第几行。

## 汇总统计结构

`SKILL.md` 第 4 步展示给用户的汇总，字段来自查询函数返回的 `manifest.summary`：

```javascript
{
  cachedRecords: 42,
  serializedChars: 123456,
  byLevel: { info: 40, error: 2 },
  byService: { "service-a": 42 },
  timeRange: { earliest: "2026-08-06 09:00:00.000", latest: "2026-08-06 09:40:00.000" }
}
```

`earliest`/`latest` 为 `null` 时表示记录里没有可比较的 `time` 字段（理论上不应发生，出现时如实报告）。
