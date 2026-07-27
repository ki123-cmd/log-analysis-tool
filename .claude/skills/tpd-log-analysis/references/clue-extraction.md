# ② 提取线索

## 输入解析

| 用户输入 | 处理 |
|---|---|
| 可信 TPD 详情链接 | 校验域名并解析 `id` |
| 纯数字 | 作为内部 ID 打开，再核对页面业务编号 |
| `OI...` | 通过页面或已验证接口精确搜索内部 ID；零条时报未找到，多条时让用户选择 |
| traceId + 日期 | 跳过工单提取，生成一个 `ready` 查询对 |
| 只有 traceId | 询问日期或工单编号 |
| 只有现象 | 询问链接、编号，或 traceId + 日期 |

搜索接口参数必须来自真实页面请求，不猜字段。

## TPD 提取

1. 用 `references/environment.md` 的详情页模板替换 `<ID>` 为本次解析出的内部 ID，得到具体 URL。
2. 先用 `browser_tabs`（action: select, index: <①会话接管中记录的工作标签>）确保操作的是本次任务专用标签，再调用 `browser_navigate` 跳转到该具体 URL——不得假设当前标签页已停在目标工单（可能是历史会话残留的其他 id）。
3. 导航后用 `browser_evaluate` 确认 `location.href` 中的 id 与本次解析出的 ID 一致；不一致则停止并报告异常跳转（如被重定向到 SSO，或标签在操作过程中被切换到了其他页面）。
4. 确认无误后，把以下短函数直接传给 `browser_evaluate`：

```javascript
() => globalThis.__tpdLogSkill.extractTpd()
```

预注入运行时在浏览器内读取 token，以相对路径获取详情与备注，只返回业务数据；token 不离开浏览器。不要先运行 Bash 生成函数源码。

分别保留以下文本来源：

1. `info.data.description`
2. `info.data.remark`
3. `remark/list` 中的每条备注

附件只记录文件名、来源和元数据，不下载内容。

## traceId 与故障时间

接受以下 traceId：

```regex
(?<![0-9A-Za-z])tencentyun@[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?![0-9A-Za-z])
(?<![0-9A-Za-z])[0-9a-z]{8}-[0-9a-z]{4}-[0-9a-z]{4}-[0-9a-z]{4}-[0-9a-z]{12}(?![0-9A-Za-z])
```

- 有 `tencentyun@` 前缀时标为 `high`。
- 裸值附近出现 `traceId`、`trace_id`、`trace ID` 或“全链路”时标为 `high`，否则标为 `candidate`。
- 按首次出现顺序去重，合并同一值的全部来源、字符位置和上下文。
- 只接受“故障时间、问题出现时间、发生时间、复现时间、操作时间”等明确标签后的时间。
- 时间优先级为描述、备注、TPD 结构化问题发生时间。创建时间只用于流转。
- 缺年份时可用工单创建年份生成候选，但标记 `yearInferred: true`；跨年或不确定时询问用户。

## 查询计划

使用提取器返回的 `queryPlan`：

- `ready`：执行 `pairs`。单个 traceId 有多个日期时，只在主日期返回 `no_logs` 后执行 `fallbackPairs`。
- `needs_confirmation`：展示 `matrix` 中每个 traceId 的候选日期，等待用户确认；不得默认执行所有组合。
- `needs_date`：询问日期。
- `no_trace`：按 `references/writeback.md` 的缺 traceId 通知流程处理。

多个 traceId 对应同一日期时，分别生成查询对；多个 traceId 与多个日期只有在每个 traceId 都存在唯一明确关联时才自动执行。
