#!/usr/bin/env python3
"""
阿里云 SLS 日志查询脚本（批改团队 aicorr-gb 项目）
用法：
  python query_sls.py --logstore aicorr-gb-corr-log --trace-id <traceId> --start "2026-08-07 12:00:00" --end "2026-08-07 20:00:00"
  python query_sls.py --logstore aicorr-gb-luke-log --trace-id <traceId> --start "..." --end "..." --count-only
"""
import argparse
import json
import os
import sys
import time
from datetime import datetime, timezone, timedelta

from aliyun.log import LogClient

if sys.stdout.encoding is None or sys.stdout.encoding.lower() != "utf-8":
    sys.stdout.reconfigure(encoding="utf-8")

# 结构化日志库：traceId 均已被解析为独立字段，用字段查询。
# 混合日志库：多数日志行只有裸 content，traceId 字段只覆盖一部分记录，
#   实测同一个 traceId 用字段查询 44 条、用全文裸词搜索 336 条 —— 全文搜索是字段查询结果的超集，
#   因此混合日志库默认用全文（裸关键字，不带字段前缀）搜索，不用 `traceId: "xxx"`。
STRUCTURED_LOGSTORES = {"aicorr-gb-luke-log", "aicorr-gb-c3po-r2d2-log"}
MIXED_LOGSTORES = {"aicorr-gb-corr-log", "aicorr-gb-thor-log"}


def load_config():
    config_path = ".mcp.json"
    if not os.path.exists(config_path):
        print(f"错误：找不到配置文件 {config_path}")
        sys.exit(1)
    with open(config_path, "r", encoding="utf-8") as f:
        config = json.load(f)
    aliyun_config = config.get("aliyun_sls", {}).get("env", {})
    if not aliyun_config:
        print("错误：.mcp.json 中未找到 aliyun_sls 配置")
        sys.exit(1)
    return aliyun_config


def parse_beijing_time(time_str):
    dt = datetime.strptime(time_str, "%Y-%m-%d %H:%M:%S")
    beijing_tz = timezone(timedelta(hours=8))
    dt_beijing = dt.replace(tzinfo=beijing_tz)
    return int(dt_beijing.timestamp())


def build_query(logstore, trace_id, raw_query):
    if raw_query:
        return raw_query
    if logstore in STRUCTURED_LOGSTORES:
        return f'traceId: "{trace_id}"'
    if logstore in MIXED_LOGSTORES:
        return f'"{trace_id}"'
    # 未登记的日志库，默认按全文处理，更保守（不会因为字段名猜错而漏查）
    return f'"{trace_id}"'


def save_result(result, output_dir, filename):
    os.makedirs(output_dir, exist_ok=True)
    filepath = os.path.join(output_dir, filename)
    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
    return filepath


def main():
    parser = argparse.ArgumentParser(description="阿里云 SLS 日志查询（批改团队）")
    parser.add_argument("--logstore", required=True, help="日志库名称，如 aicorr-gb-corr-log")
    parser.add_argument("--trace-id", help="traceId 值（和 --query 二选一）")
    parser.add_argument("--query", help="自定义 SLS 查询语句，优先于 --trace-id 自动拼接的查询")
    parser.add_argument("--start", required=True, help="开始时间（北京时间），格式：YYYY-MM-DD HH:MM:SS")
    parser.add_argument("--end", required=True, help="结束时间（北京时间），格式：YYYY-MM-DD HH:MM:SS")
    parser.add_argument("--limit", type=int, default=100, help="返回条数，默认 100")
    parser.add_argument("--count-only", action="store_true", help="只统计命中数，不落盘详情")
    parser.add_argument("--output-dir", default="./log-search-output/pigai", help="输出目录")
    args = parser.parse_args()

    if not args.trace_id and not args.query:
        print("错误：必须提供 --trace-id 或 --query 之一")
        sys.exit(1)

    config = load_config()
    endpoint = config["ALIYUN_SLS_ENDPOINT"]
    project = config["ALIYUN_SLS_PROJECT"]
    client = LogClient(endpoint, config["ALIYUN_ACCESS_KEY_ID"], config["ALIYUN_ACCESS_KEY_SECRET"])

    query = build_query(args.logstore, args.trace_id, args.query)
    from_time = parse_beijing_time(args.start)
    to_time = parse_beijing_time(args.end)

    print(f"日志库: {args.logstore}")
    print(f"查询语句: {query}")
    print(f"时间范围（北京时间）: {args.start} ~ {args.end}\n")

    logs = []
    total = 0
    try:
        gen = client.get_log_all(project, args.logstore, from_time, to_time, query=query, offset=0)
        for resp in gen:
            for log in resp.get_logs():
                total += 1
                if not args.count_only and len(logs) < args.limit:
                    logs.append(
                        {
                            "time": log.get_time(),
                            "contents": log.get_contents(),
                        }
                    )
    except Exception as e:
        print(f"错误：查询失败: {type(e).__name__}: {e}")
        sys.exit(1)

    print(f"命中 {total} 条" + ("" if args.count_only else f"，已保留前 {len(logs)} 条详情"))

    if not args.count_only and logs:
        timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
        trace_or_query = (args.trace_id or args.query).replace(":", "_").replace('"', "")[:60]
        filename = f"{trace_or_query}_{args.logstore}_{timestamp}.json"
        result = {
            "metadata": {
                "project": project,
                "logstore": args.logstore,
                "endpoint": endpoint,
                "query": query,
                "start_time": args.start,
                "end_time": args.end,
                "query_timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            },
            "count": total,
            "logs": logs,
        }
        filepath = save_result(result, args.output_dir, filename)
        print(f"详细日志已保存到: {filepath}")

    return 0


if __name__ == "__main__":
    sys.exit(main())
