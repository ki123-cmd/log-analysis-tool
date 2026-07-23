# 辅助工具与规则

## traceId 提取正则

**白名单格式（全产品线统一）**：
```regex
tencentyun@[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
```
示例：`tencentyun@12345678-1234-1234-1234-123456789abc`

**traceId 有无由功能类型决定，非产品线**（2026-07-22 实测修正）：
- **调云端引擎**（评测/OCR/识别）→ ✅ 有 traceId，走 CLS 检索
- **端侧/大模型对话** → ❌ 无 traceId，标「无法定位」或走 SN+zip（学习机整机日志，Retriever 未落地）

**学习机备注常见附带内容**（traceId 在备注，须双源扫 description + 备注）：
```regex
# SN（设备序列号，补充线索非主键）
设备号[:：]?\s*([A-Z0-9]{10,})

# 整机日志 zip 直链（学习机端侧/对话类问题备用，当前 Retriever 未实现）
https?://[^\s]+\.zip
```

## 时间窗计算

**问题发生时间**（从 TPD 问题详情提取）：
- 字段名：`问题发生时间`（中文字段名）
- 格式：`YYYY-MM-DD HH:mm:ss`

**计算逻辑**：
```python
from datetime import datetime, timedelta

def calculate_time_window(issue_time_str, window_minutes=5):
    """
    计算日志检索时间窗
    
    Args:
        issue_time_str: 问题发生时间字符串，格式 "YYYY-MM-DD HH:mm:ss"
        window_minutes: 时间窗宽度（分钟），默认 5
    
    Returns:
        (start_ts, end_ts) - Unix 时间戳（毫秒）
    """
    issue_time = datetime.strptime(issue_time_str, "%Y-%m-%d %H:%M:%S")
    
    # 前后各扩 window_minutes 分钟
    start_time = issue_time - timedelta(minutes=window_minutes)
    end_time = issue_time + timedelta(minutes=window_minutes)
    
    # 转 Unix 毫秒时间戳
    start_ts = int(start_time.timestamp() * 1000)
    end_ts = int(end_time.timestamp() * 1000)
    
    return start_ts, end_ts
```

**约束**：
- 默认窗口 ±5 分钟（共 10 分钟）
- 若问题描述明确故障持续时长，可按实际调整
- **无 traceId 时不按时间粗筛**（避免海量噪声）

## CLS 时间格式转换

CLS MCP `SearchLog` 的 `From` / `To` 参数需要 Unix 毫秒时间戳。

使用 `ConvertTimeStringToTimestamp` 工具：
```bash
# 输入时间字符串，输出毫秒时间戳
Text='2026-07-21T10:15:00.000Z' mcp__cls-mcp-server__ConvertTimeStringToTimestamp
```

## 产品线 / 功能类型判定

traceId 有无由**功能类型**决定，非产品线：

| 功能类型 | 是否有 traceId | 举例 | 能否走 CLS |
|---|---|---|---|
| 调云端引擎（评测/OCR/识别） | ✅ 有 | 英语跟读、拼音评测、作文批改、屏上批改 OCR | ✅ 能（保留期内） |
| 端侧/大模型对话 | ❌ 无 | 百科问答、成语接龙、写作助手 | ❌ 标「无法定位」或走 SN+zip |

**traceId 藏在哪**（产品线维度的提取差异）：

| 产品线 | traceId 位置 | SN | 附带 |
|---|---|---|---|
| 易听说 | **工单描述正文**（用户/一线提交即带） | 无 | 音频/xml URL |
| 学习机 | **备注（remark）**——研发排查时补的「全链路实证」 | ✅ 设备号 | SN+文本+分数+引擎响应 |

**关键**：必须双源扫描 `description 正文 + 备注`，只扫正文会系统性漏掉学习机 traceId。

## 日志保留期检查

**关键问题**（待腾讯云权限到位后确认）：
- tg-tx-aicorr-c-luke-biz-log 等主题的日志保留期是多少天？
- 若 < 150 天，则 51046（2 月 13 日故障）的日志已过期，方案对存量问题不适用

**检查逻辑**（CLS 权限到位后）：
```python
from datetime import datetime, timedelta

def check_log_retention(issue_time_str, retention_days=90):
    """
    检查日志是否在保留期内
    
    Args:
        issue_time_str: 问题发生时间字符串
        retention_days: 日志保留期（天）
    
    Returns:
        (within_retention, days_ago) - 是否在保留期内 + 距今天数
    """
    issue_time = datetime.strptime(issue_time_str, "%Y-%m-%d %H:%M:%S")
    days_ago = (datetime.now() - issue_time).days
    
    within_retention = days_ago <= retention_days
    
    return within_retention, days_ago
```

若 `within_retention == False`，报告「日志已过保留期（距今 X 天，保留期 Y 天）」，不给基于空结果的结论。

## LLM 线索提取 Prompt 模板

当硬规则正则匹配不到时，降级到 LLM 提取：

```
从以下 TPD 线上问题描述中提取定位线索：

【问题描述】
{description}

【备注】
{remarks}

请识别并提取：
1. traceId（格式如 tencentyun@<uuid> 或其他可能格式）
2. 问题发生时间（精确到秒）
3. 设备 SN / 工单号 / 日志下载链接（如有）

输出 JSON：
{
  "trace_id": "...",
  "issue_time": "YYYY-MM-DD HH:mm:ss",
  "sn": "...",
  "log_url": "...",
  "confidence": 0.0-1.0
}

若无法提取，对应字段填 null，confidence 标低。
```
