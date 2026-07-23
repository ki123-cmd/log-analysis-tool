# CLS Retriever（真实实现 - 已跑通）

腾讯云 CLS 真实检索实现。**已用个人账号密钥端到端验证通过（2026-07-21）**。

## 触发条件
环境变量 `TPD_LOG_SOURCE=cls`。

## 连接信息（实测）
- **MCP Server**：`cls-mcp-server`（stdio 方式，已在 `.mcp.json` 注册）
- **凭证**：`TENCENTCLOUD_SECRET_ID` / `TENCENTCLOUD_SECRET_KEY`（子用户密钥，CLS 只读权限）
- **地域**：`ap-beijing`（北京）

> ⚠️ 当前用的是**个人账号密钥**（临时跑通环境用）。生产 aicorr-c 日志集在**他人账号**下，权限申请中。切换时只需改 `.mcp.json` 的两行密钥 + 更新下方 TopicId。

## 验证环境（个人账号）
| 资源 | 值 |
|---|---|
| 日志集 | `test-logset` (`456be780-2262-40d4-93b9-837874b64ab4`) |
| 日志主题 | `test-topic` (`e6ce48c9-5254-40b3-851f-b30944271eac`) |
| 存储类型 | hot（热存储） |
| 保留期 | **30 天** |

### 索引字段（实测 DescribeIndex）
| 字段 | 类型 | 分词器含 @ | 说明 |
|---|---|---|---|
| `traceId` | text | ✅ 是 | 含 @ 分词，须用短语检索 |
| `level` | text | 否 | INFO/WARN/ERROR |
| `service` | text | 否 | gateway / ocr-engine |
| `message` | text | ✅ 是 | 含中文，全文可搜 |
| `duration` | long | - | 耗时（ms） |
| `machine` | text | 否 | 设备型号 |
| `app` | text | 否 | 应用包名 |

## 检索流程（实测有效的调用序列）

### Step 1：DescribeIndex（检索前必做）
```
mcp__cls-mcp-server__DescribeIndex
  Region=ap-beijing
  TopicId=<主题ID>
```
确认字段已建索引 + 分词器口径。**特别看 traceId 分词器是否含 `@`**。

### Step 2：换算时间戳
```
mcp__cls-mcp-server__ConvertTimeStringToTimestamp
  timeString=2026-07-21T10:15:00.000+08:00
```
问题发生时间 ±5 分钟 → From / To（Unix 毫秒）。

### Step 3：SearchLog（核心检索）
```
mcp__cls-mcp-server__SearchLog
  Region=ap-beijing
  TopicId=<主题ID>
  Query=traceId:"tencentyun@<uuid>"    ← ⚠️ 双引号短语检索，见下
  From=<起始毫秒>
  To=<结束毫秒>
  Sort=asc                              ← 时序正序，调用链可读
  Limit=100
```

## ⚠️ 关键坑：@ 分词（文档 3.3/4.1 核心担忧，已实测确认）

`traceId` 分词器为 `@&?|#()='",;:<>[]{}/ \n\t\r\\`，**包含 `@`**。
这意味着 `tencentyun@5752beba-...` 会被 `@` 拆成 `tencentyun` 和 `5752beba-...` 两个 token。

**实测正确姿势**：用**双引号短语检索**精确匹配整串：
```
Query=traceId:"tencentyun@5752beba-b94f-46ca-af74-514e7676c6cc"
```
✅ 实测：精确返回该 trace 全部 6 条日志，零污染。

**错误姿势**（会命中所有含 tencentyun 前缀的日志）：
```
Query=traceId:tencentyun@5752beba...   ← 不加引号，@ 拆词后污染
```

> 生产主题（tg-tx-*）的分词器可能与此不同，切换后 MUST 重新 DescribeIndex 确认。

## LogJson → 归一化记录映射

CLS 返回的每条记录 `LogJson` 是 JSON 字符串，映射到归一化格式：
```
CLS LogJson                        归一化记录
------------------------------     ------------------------
Time (外层, Unix 毫秒)          →  time
LogJson.level                   →  level
LogJson.service                 →  service
LogJson.message                 →  message
整个 LogJson 字符串              →  raw
```

映射逻辑（伪代码）：
```python
def normalize(cls_record):
    log = json.loads(cls_record["LogJson"])
    return {
        "time": ms_to_iso(cls_record["Time"]),
        "level": log.get("level", ""),
        "service": log.get("service", ""),
        "message": log.get("message", ""),
        "raw": cls_record["LogJson"],
    }
```

## 检索硬规则（承袭 spec，实测补充）
1. ✅ **检索前 DescribeIndex**：确认字段索引 + 分词器（已实测生效）
2. ✅ **traceId 用短语检索**：双引号包裹避开 @ 分词坑（已实测生效）
3. ✅ **Sort=asc**：时序正序，调用链从请求到响应可读（已实测生效）
4. **确认保留期**：故障时间早于保留期 → 报「日志已过保留期」。本主题 30 天。
5. **空结果归因**：先 `Query=*` 确认时间窗内有数据，再区分时间窗/主题/索引/确实无日志（Hook `check_empty_result.py` 已强制提示）

## 切到生产（aicorr-c 权限到位后）
1. 改 `.mcp.json`：替换 `TENCENTCLOUD_SECRET_ID` / `SECRET_KEY` 为生产子用户密钥
2. `DescribeLogsets` → 找到 aicorr-c 日志集
3. `DescribeTopics` → 确认 tg-tx-* 主题 ID
4. `DescribeIndex` → **重新确认生产主题的 traceId 分词器**（可能与测试主题不同）
5. 确认保留期是否 ≥ 目标问题的故障距今天数
