#!/usr/bin/env python3
"""
TPD Log Analysis Skill - Smoke Test

离线单元测试，覆盖不依赖网络/外部服务的纯逻辑：
1. traceId 白名单正则（正向/负向/边界）
2. 时间窗计算（±5min，Unix 毫秒，时区）
3. LogJson → 归一化映射（字段缺失兜底）

运行：python scripts/smoke_test.py
"""

import unittest
import re
import json
from datetime import datetime, timedelta, timezone


# ============ 1. traceId 白名单正则 ============

TRACEID_PATTERN = re.compile(
    r'tencentyun@[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
)


class TestTraceIdRegex(unittest.TestCase):
    """traceId 白名单正则测试"""

    def test_valid_traceid(self):
        """正向：合法 traceId 格式"""
        valid = [
            "tencentyun@12345678-1234-1234-1234-123456789abc",
            "tencentyun@c140916f-ecb0-4b73-a8c7-6309582f00ab",  # 易听说 51198 实测
            "tencentyun@5752beba-b94f-46ca-af74-514e7676c6cc",  # OCR 测试样本
            "tencentyun@f6a6d1ee-5cbb-4286-ac35-e8a3ca1c2510",  # 学习机 51408 之一
        ]
        for trace in valid:
            with self.subTest(trace=trace):
                self.assertIsNotNone(TRACEID_PATTERN.search(trace))

    def test_invalid_traceid(self):
        """负向：不匹配白名单的格式（应拒绝，不擅自当 traceId）"""
        invalid = [
            "requestId:abc-123-def",             # 其他 ID 格式
            "tencentyun@",                        # 缺 UUID
            "tencentyun@ZZZZZZZZ-1234-1234-1234-123456789abc",  # 非小写 hex
            "tencentyun@12345678-1234-1234-123456789abc",  # UUID 段数不对
            "aliyun@12345678-1234-1234-1234-123456789abc",     # 前缀错误
            "12345678-1234-1234-1234-123456789abc",             # 缺前缀
        ]
        for trace in invalid:
            with self.subTest(trace=trace):
                self.assertIsNone(TRACEID_PATTERN.search(trace))

    def test_extract_multiple(self):
        """边界：一条描述含多个 traceId（实测常见，最多 6 个）"""
        text = """
        用户反复试了多次：
        第一次 tencentyun@aaaaaaaa-1111-1111-1111-111111111111
        第二次 tencentyun@bbbbbbbb-2222-2222-2222-222222222222
        第三次 tencentyun@cccccccc-3333-3333-3333-333333333333
        """
        matches = TRACEID_PATTERN.findall(text)
        self.assertEqual(len(matches), 3)
        self.assertEqual(matches[0], "tencentyun@aaaaaaaa-1111-1111-1111-111111111111")


# ============ 2. 时间窗计算 ============

def calculate_time_window(issue_time_str, window_minutes=5):
    """
    计算日志检索时间窗（±window_minutes）

    Args:
        issue_time_str: "YYYY-MM-DD HH:mm:ss" (假设 UTC+8)
        window_minutes: 时间窗宽度（分钟）

    Returns:
        (start_ms, end_ms) - Unix 毫秒时间戳
    """
    # TPD "问题发生时间"字段无时区标识，按 UTC+8 解析
    dt = datetime.strptime(issue_time_str, "%Y-%m-%d %H:%M:%S")
    dt = dt.replace(tzinfo=timezone(timedelta(hours=8)))

    start_dt = dt - timedelta(minutes=window_minutes)
    end_dt = dt + timedelta(minutes=window_minutes)

    return int(start_dt.timestamp() * 1000), int(end_dt.timestamp() * 1000)


class TestTimeWindow(unittest.TestCase):
    """时间窗计算测试"""

    def test_basic_window(self):
        """基础：±5 分钟"""
        issue_time = "2026-07-15 10:21:19"
        start_ms, end_ms = calculate_time_window(issue_time, window_minutes=5)

        # 反解验证
        start_dt = datetime.fromtimestamp(start_ms / 1000, tz=timezone(timedelta(hours=8)))
        end_dt = datetime.fromtimestamp(end_ms / 1000, tz=timezone(timedelta(hours=8)))

        self.assertEqual(start_dt.strftime("%Y-%m-%d %H:%M:%S"), "2026-07-15 10:16:19")
        self.assertEqual(end_dt.strftime("%Y-%m-%d %H:%M:%S"), "2026-07-15 10:26:19")

    def test_millisecond_precision(self):
        """Unix 毫秒精度"""
        start_ms, end_ms = calculate_time_window("2026-07-15 10:00:00")
        self.assertTrue(start_ms > 1_000_000_000_000)  # 毫秒级时间戳
        self.assertTrue(end_ms > start_ms)
        self.assertEqual(end_ms - start_ms, 10 * 60 * 1000)  # 10 分钟 = 600000 ms

    def test_timezone_aware(self):
        """时区感知：UTC+8"""
        # 2026-07-15 10:00:00 UTC+8 = 2026-07-15 02:00:00 UTC
        start_ms, _ = calculate_time_window("2026-07-15 10:00:00", window_minutes=0)
        utc_dt = datetime.fromtimestamp(start_ms / 1000, tz=timezone.utc)
        self.assertEqual(utc_dt.hour, 2)  # UTC 比 UTC+8 早 8 小时


# ============ 3. LogJson → 归一化映射 ============

def normalize_cls_record(cls_record):
    """
    CLS 返回记录 → 归一化格式

    Args:
        cls_record: {
            "Time": <Unix 毫秒>,
            "LogJson": "<JSON 字符串>",
            "TopicName": "..."
        }

    Returns:
        {
            "time": <ISO 字符串>,
            "level": <level 字段或空>,
            "service": <service 字段或 topic 名兜底>,
            "message": <message 字段或空>,
            "raw": <LogJson 原文>
        }
    """
    log = json.loads(cls_record["LogJson"])

    # 时间戳转 ISO（UTC+8）
    dt = datetime.fromtimestamp(
        cls_record["Time"] / 1000,
        tz=timezone(timedelta(hours=8))
    )
    time_str = dt.strftime("%Y-%m-%d %H:%M:%S.%f")[:-3]  # 保留毫秒

    return {
        "time": time_str,
        "level": log.get("level", ""),
        "service": log.get("service") or cls_record.get("TopicName", ""),
        "message": log.get("message", ""),
        "raw": cls_record["LogJson"],
    }


class TestNormalization(unittest.TestCase):
    """LogJson → 归一化映射测试"""

    def test_complete_record(self):
        """完整字段"""
        cls_record = {
            "Time": 1784102479728,  # 2026-07-15 10:21:19.728 UTC+8 的正确时间戳
            "LogJson": json.dumps({
                "level": "ERROR",
                "service": "ise-engine",
                "message": "score saturation",
                "trace": "tencentyun@c140916f-..."
            }),
            "TopicName": "ise-topic"
        }
        normalized = normalize_cls_record(cls_record)

        self.assertEqual(normalized["level"], "ERROR")
        self.assertEqual(normalized["service"], "ise-engine")
        self.assertIn("score saturation", normalized["message"])
        self.assertIn("2026-07-15", normalized["time"])

    def test_missing_service_fallback(self):
        """字段缺失兜底：service 用 TopicName"""
        cls_record = {
            "Time": 1784102479728,
            "LogJson": json.dumps({"level": "INFO", "message": "test"}),
            "TopicName": "fallback-topic"
        }
        normalized = normalize_cls_record(cls_record)
        self.assertEqual(normalized["service"], "fallback-topic")

    def test_empty_fields(self):
        """空字段不崩溃"""
        cls_record = {
            "Time": 1784102479728,
            "LogJson": json.dumps({}),  # 完全空
            "TopicName": "empty-topic"
        }
        normalized = normalize_cls_record(cls_record)
        self.assertEqual(normalized["level"], "")
        self.assertEqual(normalized["message"], "")
        self.assertEqual(normalized["service"], "empty-topic")


# ============ 运行 ============

if __name__ == "__main__":
    unittest.main(verbosity=2)
