# 辅助工具与规则

## 脚本

- **`notify_creator.py`** —— 工单缺 traceId 时，调讯飞机器人 webhook 通知创建人回工单补充。读环境变量 `IFLYTEK_WEBHOOK_URL`，最简 text 消息体（飞书 `msg_type`/`content.text` 格式），测试环境创建人默认「武双科」。用法见下方「traceId 提取与缺失处理」。

## traceId 提取正则

**白名单格式（全产品线统一）**：
```regex
tencentyun@[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
```
示例：`tencentyun@12345678-1234-1234-1234-123456789abc`

**所有问题都要求带 traceId**（2026-07-23 口径统一）：
- traceId 是 CLS 检索的唯一必要锚点，格式全产品线统一 `tencentyun@<uuid>`
- **三源扫描后无 traceId → 讯飞通知创建人补**（`notify_creator.py`），不标「无法定位」跳过
- 端侧整机日志包（zip）**只记文件名，不下载/不检索**

**学习机备注常见附带内容**（traceId 常在备注，须三源扫 `info.data.description` + `info.data.remark` + `remark/list` 接口）：
```regex
# SN（设备序列号，必抓；缺失只标注不阻断，学习机类必带）
设备号[:：]?\s*([A-Z0-9]{10,})

# 整机日志 zip 直链/附件（只记录文件名，不下载不检索）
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

## traceId 提取与缺失处理

**所有问题都要求带 traceId**——它是日志检索的唯一必要锚点。检索凭 traceId 走白泽（生产主用，见 `retrievers/baize_retriever.md`），端侧整机日志包不作为检索来源。

**traceId 藏在哪**（产品线维度的提取差异）：

| 产品线 | traceId 位置 | SN | 附带 |
|---|---|---|---|
| 易听说 | **工单描述正文**（用户/一线提交即带） | 无 | 音频/xml URL |
| 学习机 | **备注（remark）**——研发排查时补的「全链路实证」 | ✅ 设备号 | SN+文本+分数+引擎响应 |

**关键**：必须三源扫描 `info.data.description 正文 + info.data.remark 主表字段 + remark/list 备注接口`。只扫正文会系统性漏掉学习机 traceId。

**三源都扫不到 traceId** → 不是「端侧无 trace 属预期」，而是数据不全（多为漏填）：
```bash
# 讯飞通知创建人回工单补 traceId（测试环境创建人默认武双科）
export IFLYTEK_WEBHOOK_URL="https://open.xfchat.iflytek.com/open-apis/bot/v2/hook/xxxx"
python notify_creator.py --issue <工单号> --title "<标题>"        # 真发
python notify_creator.py --issue <工单号> --dry-run              # 仅核对消息体
```
补到 traceId 后再走白泽检索。

## 日志保留期检查（白泽：近 1 个月）

白泽看板**仅支持查询近 1 个月的日志**。故障时间早于 1 个月前 → 报「超白泽可查范围（近1个月）」，不给基于空结果的结论。

```python
from datetime import datetime, timedelta

def within_baize_range(issue_time_str, retention_days=30):
    """
    检查故障时间是否在白泽可查范围内（近 1 个月）。

    Args:
        issue_time_str: 问题发生时间字符串
        retention_days: 白泽保留期，近 1 个月 ≈ 30 天

    Returns:
        (within_range, days_ago) - 是否在可查范围内 + 距今天数
    """
    issue_time = datetime.strptime(issue_time_str, "%Y-%m-%d %H:%M:%S")
    days_ago = (datetime.now() - issue_time).days
    within_range = days_ago <= retention_days
    return within_range, days_ago
```

若 `within_range == False`，报告「超白泽可查范围（距今 X 天，仅近 1 个月）」，不给基于空结果的结论。

> 注：原 CLS 各主题保留期只有 3~7 天（逐主题不同，见 `cls_playwright_retriever.md` 映射表），仅在回退 CLS 时适用。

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
