# huawei-lts-log-search 实施笔记

## 1. 已接入的日志组

### 1.1 批改团队（3个日志组）

| 日志组名称 | log_group_id | 日志流数量 | 日志流列表 | traceId 字段名 | 备注 |
|---|---|---|---|---|---|
| 智批改公共集群 | 7a78afaa-6cb9-44c6-877d-f535ea093250 | 2个 | 智批改集群业务日志、智批改集群错误日志 | 待验证 | 批改业务公共服务日志 |
| 智批改批阅机集群 | 7a1e33ab-699e-4cbb-99da-a257eaa77cc4 | 2个 | 批阅机集群业务日志、批阅机集群错误日志 | 待验证 | 批阅机相关日志 |
| 智批改作业集群 | f3c468e5-b7be-4fd1-882d-1b8956cb09b5 | 2个 | 作业集群业务日志、作业服务日志 | 待验证 | 作业处理相关日志 |

### 1.2 推荐团队（1个日志组）

| 日志组名称 | log_group_id | 常用日志流 | traceId 字段名 | 备注 |
|---|---|---|---|---|
| lts-tuijian-log | 待补充 | 待补充 | 待验证 | Java 服务日志，来自 `recommend-log-search` skill 第 9 节 |

**📝 待补全信息**：
- 各日志组的实际 ID（首次查询时通过 `ListLogGroups` 获取后回填）
- 各日志组下有哪些日志流（通过 `ListLogStreams` 获取后回填）
- traceId 等关键字段的实际名称（查询少量日志验证字段结构后回填）

## 2. 认证配置

### 2.1 .mcp.json 配置模板

在项目根目录的 `.mcp.json` 中添加：

```json
{
  "huawei_lts": {
    "env": {
      "HUAWEI_ACCESS_KEY": "<从华为云控制台获取>",
      "HUAWEI_SECRET_KEY": "<从华为云控制台获取>",
      "HUAWEI_PROJECT_ID": "<华为云项目 ID>",
      "HUAWEI_REGION": "cn-north-4"
    }
  }
}
```

### 2.2 AK/SK 获取方式

1. 登录华为云控制台
2. 进入 "我的凭证" → "访问密钥"
3. 创建访问密钥（AK/SK）
4. **注意**：SK 只在创建时显示一次，务必妥善保存

### 2.3 项目 ID 获取方式

1. 登录华为云控制台
2. 进入 LTS 服务页面
3. 在 URL 中可以看到项目 ID，或在 "我的凭证" → "API凭证" 中查看

## 3. 已验证的查询场景

### 3.1 统计日志数量（count-only）

**场景**：查询某个日志组在指定时间范围内的日志总数

```bash
python .claude/skills/huawei-lts-log-search/query_lts.py \
  --log-group "智批改公共集群" \
  --keyword "*" \
  --start "2026-08-07 20:00:00" \
  --end "2026-08-07 20:15:00" \
  --count-only
```

**返回示例**：
```
正在查找日志组: 智批改公共集群
找到日志组 ID: xxx
正在查询日志流...
找到 2 个日志流
  - app-log (ID: xxx)
  - error-log (ID: xxx)

查询时间范围（UTC）: 2026-08-07 12:00:00 ~ 2026-08-07 12:15:00
查询关键字: *
只统计数量

正在查询日志流: app-log
  命中 1234 条
正在查询日志流: error-log
  命中 56 条

============================================================
查询完成，总计命中 1290 条日志
============================================================
```

### 3.2 查询指定 traceId

**场景**：查询某个 traceId 的详细日志

```bash
python .claude/skills/huawei-lts-log-search/query_lts.py \
  --log-group "智批改公共集群" \
  --keyword "trace_id:\"f0361e8d93f0436bbbdfa87322e2c41c\"" \
  --start "2026-08-07 12:00:00" \
  --end "2026-08-07 20:00:00" \
  --limit 100
```

**⚠️ 注意**：
- 字段名 `trace_id` 可能因服务而异，首次查询时需要验证
- 时间是**北京时间**，脚本会自动转换为 UTC
- 返回结果会自动落盘到 `./log-search-output/huawei-lts/`

## 4. 常见问题与解决方案

### 4.1 认证失败

**错误信息**：`The request authentication information is invalid`

**解决方案**：
1. 检查 `.mcp.json` 中的 AK/SK 是否正确
2. 确认 AK/SK 没有过期
3. 确认当前 IAM 用户有 LTS 读取权限

### 4.2 找不到日志组

**错误信息**：`未找到日志组 'xxx'`

**解决方案**：
1. 运行 `python query_lts.py --log-group "任意名称" ...` 会列出所有可用日志组
2. 检查日志组名称是否完全一致（区分大小写）
3. 确认 PROJECT_ID 和 REGION 是否正确

### 4.3 查询超时

**错误信息**：`ReadTimeout` 或 `RequestTimeout`

**解决方案**：
1. 缩小时间范围（建议单次查询不超过 24 小时）
2. 减少 `--limit` 参数值
3. 使用 `--count-only` 只统计数量

### 4.4 字段名不存在

**错误信息**：查询返回 0 条，但确定应该有数据

**解决方案**：
1. 先用 `--keyword "*" --limit 10` 查询少量日志
2. 查看返回的日志结构，确认 traceId 等字段的实际名称
3. 更新 NOTES.md 中的字段名对照表

## 5. 性能优化建议

### 5.1 时间范围选择

- **最佳**：15 分钟以内，响应快
- **良好**：1 小时以内，可接受
- **谨慎**：1-24 小时，可能较慢
- **避免**：超过 24 小时，容易超时

### 5.2 limit 参数设置

- `--count-only`：只统计数量，最快
- `--limit 10`：快速查看样例
- `--limit 100`：默认值，平衡性能和完整性
- `--limit 1000+`：大量数据，较慢

### 5.3 日志流选择

- 明确知道日志流名称时，使用 `--log-stream` 参数指定
- 不确定时，先不指定，脚本会列出所有日志流，然后再指定查询

## 6. 待验证信息清单

### 6.1 批改团队

- [ ] 智批改公共集群的 log_group_id
- [ ] 智批改公共集群下的日志流列表
- [ ] 智批改公共集群的 traceId 字段名（可能是 `trace_id`、`traceId`、`TRACEID`）
- [ ] 智批改批阅机集群的基本信息
- [ ] 智批改作业集群的基本信息

### 6.2 推荐团队

- [ ] lts-tuijian-log 的 log_group_id
- [ ] lts-tuijian-log 下的日志流列表
- [ ] lts-tuijian-log 的 traceId 字段名
- [ ] 是否与 CCE `aiec-bp` 集群共用同一套 LTS 后端（来自 `recommend-log-search` skill 第 9 节的疑问）

### 6.3 其他团队

当接入新团队时，补充到第 1 节的表格中，并更新本清单。

## 7. 与其他 skill 的关系

### 7.1 与 recommend-log-search 的关系

`recommend-log-search` skill 第 9 节提到推荐团队的华为云日志：
- CCE 集群管理 `aiec-bp`（智枢平台日志、工作流编排日志）
- LTS 日志组 `lts-tuijian-log`（Java 服务日志）

本 skill 已将 `lts-tuijian-log` 纳入支持范围。关于 `aiec-bp` 与 `lts-tuijian-log` 的关系（是否是同一套 LTS 后端的不同日志组）需要进一步确认。

### 7.2 与 unified-log-search 的关系

`unified-log-search` 是统一日志检索编排入口，串联大数据平台（log-search）和团队专属日志检索（recommend-log-search 等）。

如果批改团队的华为云日志查询需要纳入统一编排流程，需要：
1. 在 `unified-log-search` 中添加批改团队的路由规则
2. 将本 skill 作为批改团队专属日志查询的一个数据源

目前本 skill 是独立的，可以单独使用，也可以被其他 skill 调用。

## 8. 更新记录

| 日期 | 更新内容 | 更新人 |
|---|---|---|
| 2026-08-07 | 创建 huawei-lts-log-search skill，完成 SKILL.md 和 query_lts.py | - |
| 2026-08-07 | 添加 NOTES.md，记录待验证信息和使用说明 | - |
