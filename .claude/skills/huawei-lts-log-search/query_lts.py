#!/usr/bin/env python3
"""
华为云 LTS 日志查询脚本
用法：python query_lts.py --log-group "智批改公共集群" --keyword "*" --start "2026-08-07 20:00:00" --end "2026-08-07 20:15:00" --count-only
"""
import argparse
import json
import os
import sys
from datetime import datetime, timezone, timedelta
from huaweicloudsdkcore.auth.credentials import BasicCredentials
from huaweicloudsdkcore.exceptions import exceptions
from huaweicloudsdklts.v2 import LtsClient
from huaweicloudsdklts.v2.region.lts_region import LtsRegion
from huaweicloudsdklts.v2.model import (
    ListLogGroupsRequest,
    ListLogStreamsRequest,
    ListLogsRequest,
    QueryLtsLogParams
)


def load_config():
    """从 .mcp.json 读取配置"""
    config_path = '.mcp.json'
    if not os.path.exists(config_path):
        print(f"错误：找不到配置文件 {config_path}")
        sys.exit(1)

    with open(config_path, 'r', encoding='utf-8') as f:
        config = json.load(f)

    huawei_config = config.get('huawei_lts', {}).get('env', {})
    if not huawei_config:
        print("错误：.mcp.json 中未找到 huawei_lts 配置")
        sys.exit(1)

    return huawei_config


def init_client(config):
    """初始化 LTS 客户端"""
    try:
        credentials = BasicCredentials(
            config['HUAWEI_ACCESS_KEY'],
            config['HUAWEI_SECRET_KEY'],
            config['HUAWEI_PROJECT_ID']
        )
        return LtsClient.new_builder() \
            .with_credentials(credentials) \
            .with_region(LtsRegion.value_of(config.get('HUAWEI_REGION', 'cn-north-4'))) \
            .build()
    except Exception as e:
        print(f"错误：初始化 LTS 客户端失败: {e}")
        sys.exit(1)


def find_log_group(client, group_name):
    """根据名称查找日志组 ID"""
    try:
        request = ListLogGroupsRequest()
        response = client.list_log_groups(request)

        if not response.log_groups:
            return None

        for group in response.log_groups:
            if group.log_group_name == group_name:
                return group.log_group_id

        return None
    except exceptions.ClientRequestException as e:
        print(f"错误：查询日志组失败: {e.error_msg}")
        return None


def list_log_streams(client, log_group_name):
    """列出日志组下的所有日志流"""
    try:
        request = ListLogStreamsRequest(log_group_name=log_group_name)
        response = client.list_log_streams(request)
        return response.log_streams if response.log_streams else []
    except exceptions.ClientRequestException as e:
        print(f"错误：查询日志流失败: {e.error_msg}")
        return []


def search_logs(client, log_group_id, log_stream_id, start_time, end_time, keyword, limit=100, count_only=False):
    """搜索日志"""
    try:
        # 转换为 UTC 时间戳（毫秒，字符串）
        start_ts = str(int(start_time.timestamp() * 1000))
        end_ts = str(int(end_time.timestamp() * 1000))

        body = QueryLtsLogParams(
            start_time=start_ts,
            end_time=end_ts,
            keywords=keyword,
            is_count=count_only,
            limit=min(limit, 100)
        )
        request = ListLogsRequest(log_group_id=log_group_id, log_stream_id=log_stream_id, body=body)
        response = client.list_logs(request)
        return response
    except exceptions.ClientRequestException as e:
        print(f"错误：查询日志失败: {e.error_msg}")
        return None


def parse_beijing_time(time_str):
    """解析北京时间字符串为 UTC datetime"""
    # 解析为 naive datetime（假设是北京时间）
    dt = datetime.strptime(time_str, '%Y-%m-%d %H:%M:%S')
    # 添加北京时区（UTC+8）
    beijing_tz = timezone(timedelta(hours=8))
    dt_beijing = dt.replace(tzinfo=beijing_tz)
    # 转换为 UTC
    dt_utc = dt_beijing.astimezone(timezone.utc)
    return dt_utc


def save_result(result, output_dir, filename):
    """保存结果到文件"""
    os.makedirs(output_dir, exist_ok=True)
    filepath = os.path.join(output_dir, filename)
    with open(filepath, 'w', encoding='utf-8') as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
    return filepath


def main():
    parser = argparse.ArgumentParser(description='华为云 LTS 日志查询')
    parser.add_argument('--log-group', required=True, help='日志组名称')
    parser.add_argument('--log-stream', help='日志流名称（可选，不指定则查询所有日志流）')
    parser.add_argument('--keyword', default='*', help='查询关键字，默认 * 查询所有')
    parser.add_argument('--start', required=True, help='开始时间（北京时间），格式：YYYY-MM-DD HH:MM:SS')
    parser.add_argument('--end', required=True, help='结束时间（北京时间），格式：YYYY-MM-DD HH:MM:SS')
    parser.add_argument('--limit', type=int, default=100, help='返回条数，默认 100')
    parser.add_argument('--count-only', action='store_true', help='只返回计数，不返回详细日志')
    parser.add_argument('--output-dir', default='./log-search-output/huawei-lts', help='输出目录')
    args = parser.parse_args()

    # 初始化
    config = load_config()
    client = init_client(config)

    # 查找日志组
    print(f"正在查找日志组: {args.log_group}")
    log_group_id = find_log_group(client, args.log_group)
    if not log_group_id:
        print(f"错误：未找到日志组 '{args.log_group}'")
        print("可用的日志组：")
        try:
            request = ListLogGroupsRequest()
            response = client.list_log_groups(request)
            if response.log_groups:
                for group in response.log_groups:
                    print(f"  - {group.log_group_name} (ID: {group.log_group_id})")
        except:
            pass
        sys.exit(1)

    print(f"找到日志组 ID: {log_group_id}")

    # 列出日志流
    print("正在查询日志流...")
    log_streams = list_log_streams(client, args.log_group)
    if not log_streams:
        print(f"错误：日志组 '{args.log_group}' 下没有日志流")
        sys.exit(1)

    print(f"找到 {len(log_streams)} 个日志流")
    for stream in log_streams:
        print(f"  - {stream.log_stream_name} (ID: {stream.log_stream_id})")

    # 确定要查询的日志流
    target_streams = []
    if args.log_stream:
        # 查找指定的日志流
        for stream in log_streams:
            if stream.log_stream_name == args.log_stream:
                target_streams.append(stream)
                break
        if not target_streams:
            print(f"错误：未找到日志流 '{args.log_stream}'")
            sys.exit(1)
    else:
        # 查询所有日志流
        target_streams = log_streams

    # 解析时间
    start_time = parse_beijing_time(args.start)
    end_time = parse_beijing_time(args.end)

    print(f"\n查询时间范围（UTC）: {start_time.strftime('%Y-%m-%d %H:%M:%S')} ~ {end_time.strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"查询关键字: {args.keyword}")
    print(f"{'只统计数量' if args.count_only else f'返回最多 {args.limit} 条日志'}\n")

    # 查询日志
    total_count = 0
    all_results = []

    for stream in target_streams:
        print(f"正在查询日志流: {stream.log_stream_name}")
        response = search_logs(
            client,
            log_group_id,
            stream.log_stream_id,
            start_time,
            end_time,
            args.keyword,
            args.limit,
            args.count_only
        )

        if response:
            count = response.count if response.count else 0
            total_count += count
            print(f"  命中 {count} 条")

            if not args.count_only and response.logs:
                result = {
                    "metadata": {
                        "log_group_name": args.log_group,
                        "log_group_id": log_group_id,
                        "log_stream_name": stream.log_stream_name,
                        "log_stream_id": stream.log_stream_id,
                        "query": args.keyword,
                        "start_time": args.start,
                        "end_time": args.end,
                        "query_timestamp": datetime.now().strftime('%Y-%m-%d %H:%M:%S')
                    },
                    "count": count,
                    "logs": [
                        {
                            "line_num": log.line_num,
                            "content": log.content,
                            "labels": log.labels if log.labels else {}
                        }
                        for log in response.logs
                    ]
                }
                all_results.append(result)

    # 汇总结果
    print(f"\n{'='*60}")
    print(f"查询完成，总计命中 {total_count} 条日志")
    print(f"{'='*60}")

    # 落盘
    if not args.count_only and all_results:
        timestamp = datetime.now().strftime('%Y%m%d%H%M%S')
        keyword_safe = args.keyword.replace(':', '_').replace('"', '').replace('*', 'all')[:50]
        filename = f"{keyword_safe}_{args.log_group}_{timestamp}.json"

        combined_result = {
            "summary": {
                "total_count": total_count,
                "log_group": args.log_group,
                "time_range": f"{args.start} ~ {args.end}",
                "streams_count": len(all_results)
            },
            "streams": all_results
        }

        filepath = save_result(combined_result, args.output_dir, filename)
        print(f"\n详细日志已保存到: {filepath}")

    return 0


if __name__ == '__main__':
    sys.exit(main())
