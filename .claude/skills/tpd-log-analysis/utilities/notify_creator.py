#!/usr/bin/env python3
"""预览或发送“工单缺 traceId”普通文本通知。"""

import argparse
import json
import os
import sys
import urllib.request

FIXED_CREATOR = "武双科"

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass


def build_text(issue: str, creator: str, title: str = "") -> str:
    creator = creator.strip()
    if not creator:
        raise ValueError("接收人为空")
    lines = [
        f"接收人：{creator}",
        "【工单缺 traceId 待补充】",
        f"工单号：{issue}",
    ]
    if title:
        lines.append(f"标题：{title}")
    lines.append(
        "该工单描述与备注三类来源均未找到高可信 traceId，无法定位云端日志。"
        "请回工单补充对应操作的 traceId，补充后即可继续排查。"
    )
    return "\n".join(lines)


def send(url: str, content: str) -> str:
    body = json.dumps(
        {"msg_type": "text", "content": {"text": content}},
        ensure_ascii=False,
    ).encode("utf-8")
    request = urllib.request.Request(
        url,
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        if response.status < 200 or response.status >= 300:
            raise RuntimeError(f"webhook HTTP {response.status}")
        return response.read().decode("utf-8", errors="replace")


def parse_success(raw: str) -> bool:
    try:
        payload = json.loads(raw)
    except json.JSONDecodeError:
        return False
    return payload.get("code") == 0


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="工单缺 traceId 普通文本通知")
    parser.add_argument("--issue", required=True, help="工单号")
    parser.add_argument("--title", default="", help="工单标题")
    parser.add_argument(
        "--creator",
        default=FIXED_CREATOR,
        help=f"接收人，当前固定为 {FIXED_CREATOR}",
    )
    parser.add_argument(
        "--send",
        action="store_true",
        help="实际发送；不提供时只预览",
    )
    args = parser.parse_args(argv)

    try:
        content = build_text(args.issue, args.creator, args.title)
    except ValueError:
        print("[停止] 接收人为空，请先询问用户接收人。")
        return 2

    if not args.send:
        print("[预览] 未发送。只有用户明确回复“确认发送”后才可使用 --send。")
        print(content)
        return 0

    webhook_url = os.environ.get("IFLYTEK_WEBHOOK_URL", "").strip()
    if not webhook_url:
        print("[错误] 未配置 IFLYTEK_WEBHOOK_URL。")
        return 2

    print(f"[发送] 工单 {args.issue} → {args.creator}")
    try:
        raw = send(webhook_url, content)
    except Exception as error:
        print(f"[错误] webhook 调用失败：{error}")
        return 1

    if not parse_success(raw):
        print(f"[错误] 平台未返回明确成功 code=0：{raw}")
        return 1
    print("[发送] 平台确认成功。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
