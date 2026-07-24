# 归一化日志记录格式（标准接口）

所有 Retriever（白泽/Mock）都必须输出统一的归一化记录格式，供④分析步骤使用。

## 标准格式

```javascript
{
  time: string,      // 人读时间格式 "YYYY-MM-DD HH:mm:ss.SSS"
  level: string,     // "info" | "error" | "warn"
  service: string,   // 服务名称（如 "ai-server"、"智批改"）
  message: string,   // 主要日志内容（拼接或摘要）
  raw: object        // 原始日志完整数据（保留所有字段）
}
```

## 字段说明

### `time`
- **格式**：`YYYY-MM-DD HH:mm:ss.SSS`（毫秒可选）
- **来源**：白泽的"请求开始时间"字段
- **要求**：必须是人读格式，不能是 Unix 时间戳
- **转换**：白泽已返回人读格式，直接使用

### `level`
- **标准值**：`info`（正常）/ `error`（错误）/ `warn`（警告）
- **映射规则**：
  - 白泽：`状态码=1 且 执行结果=成功` → `info`，否则 → `error`
  - Mock：预设固定值

### `service`
- **含义**：产生日志的服务/模块名称
- **来源**：白泽的"服务名称"字段
- **兜底**：如果无此字段，填 `"unknown"`

### `message`
- **含义**：日志的主要内容，供分析步骤快速理解
- **拼接规则**：
  - 白泽：`log_detail | errorInfo | 请求URL`（用 ` | ` 连接非空字段）
  - Mock：预设消息
  - 兜底：如果无明确消息字段，填 `"无详细日志"`

### `raw`
- **含义**：原始日志的**完整数据**，保留所有平台字段
- **用途**：
  - 分析步骤需要深入查看某些字段时使用
  - traceId/userId/deviceId 等关键字段放在 `raw` 中
  - 作为日志引用证据时，展示原始字段
- **要求**：不要过滤任何平台返回的字段

## 各平台映射规则

详细映射规则见各 retriever 文档：
- 白泽：`retrievers/baize_retriever.md` "LogRow → 归一化记录映射"章节
- Mock：`retrievers/mock_retriever.md` 预设示例

## ④分析步骤的使用约定

1. **只读归一化格式，对来源无感知**：④分析不知道日志来自白泽还是Mock，只看 `{time, level, service, message, raw}`
2. **引用日志时必须标明来源**：`[{time}] {service}: {message}`
3. **深度字段访问**：需要特定平台字段时，从 `raw` 中读取（注意不同平台字段名可能不同）

## 扩展新平台时

1. 实现新 retriever
2. 定义该平台字段 → 归一化格式的映射规则
3. 更新该 retriever 文档中的"归一化记录映射"章节
4. **不修改本文档**（标准接口不变）
