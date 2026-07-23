#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
讯飞机器人通知：工单缺 traceId 时，通知创建人补充。

用途：② 提取线索阶段三源扫描（description + info.data.remark + remark/list）后
      仍无 traceId → 这不是「端侧无 trace 属预期」，而是数据不全。
      调讯飞机器人 webhook 发一条最简 text 消息，@提醒创建人回工单补 traceId。

为什么是通知而不是跳过：
  新口径下所有上报问题都要求带 traceId（云端调用流水的唯一锚点）。
  三源都扫不到 → 大概率是一线/创建人漏填，催补比标「无法定位」跳过更有价值。

鉴权/配置：
  webhook URL 从环境变量 IFLYTEK_WEBHOOK_URL 读，不硬编码进仓库。
  测试环境创建人固定为「武双科」，可用 --creator 覆盖为真实创建人。

用法：
  # 先设环境变量（PowerShell）：$env:IFLYTEK_WEBHOOK_URL = "https://open.xfchat.iflytek.com/open-apis/bot/v2/hook/xxxx"
  python notify_creator.py --issue 51488 --title "英语跟读评测漏读"
  python notify_creator.py --issue 51488 --creator 武双科 --url "https://.../hook/xxxx"
"""
import argparse
import json
import os
import sys
import urllib.request

# 测试环境创建人兜底：定位到本人，避免误扰真实同事
DEFAULT_CREATOR = "武双科"

# Windows 控制台默认 GBK，消息含中文/emoji 会 UnicodeEncodeError → 强制 UTF-8
try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass


def log(msg):
    print(msg, flush=True)


def build_text(issue, creator, title):
    """拼最简 text 消息体。讯飞机器人 webhook 认 {"msgtype":"text","text":{"content":...}}。"""
    lines = [
        f"【工单缺 traceId 待补充】",
        f"工单号：{issue}",
    ]
    if title:
        lines.append(f"标题：{title}")
    lines.append(
        f"@{creator} 该工单描述与备注（含 remark/list）三源扫描后均未找到 traceId，"
        f"无法定位云端日志。请回工单补充对应操作的 traceId（格式 tencentyun@<uuid>），"
        f"补后即可继续排查。"
    )
    return "\n".join(lines)


def send(url, content):
    """POST 最简 text 到讯飞机器人 webhook。返回 (ok, 平台响应文本)。

    讯飞星火/xfchat 机器人是飞书(Lark)体系,认飞书自定义机器人格式:
      {"msg_type":"text","content":{"text": ...}}
    注意是 msg_type(下划线)+ content.text,不是钉钉的 msgtype + text.content。
    """
    body = json.dumps(
        {"msg_type": "text", "content": {"text": content}},
        ensure_ascii=False,
    ).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        raw = resp.read().decode("utf-8", errors="replace")
        return resp.status == 200, raw


def main():
    ap = argparse.ArgumentParser(description="讯飞机器人：工单缺 traceId 通知创建人")
    ap.add_argument("--issue", required=True, help="工单号，如 51488")
    ap.add_argument("--creator", default=DEFAULT_CREATOR,
                    help=f"创建人（测试环境默认 {DEFAULT_CREATOR}）")
    ap.add_argument("--title", default="", help="工单标题（可选，便于识别）")
    ap.add_argument("--url", default=os.environ.get("IFLYTEK_WEBHOOK_URL"),
                    help="讯飞机器人 webhook URL，缺省读环境变量 IFLYTEK_WEBHOOK_URL")
    ap.add_argument("--dry-run", action="store_true",
                    help="只打印消息体不真发，用于核对内容")
    args = ap.parse_args()

    content = build_text(args.issue, args.creator, args.title)

    if args.dry_run:
        log("[dry-run] 将发送以下消息，不实际调用 webhook：")
        log(content)
        return 0

    if not args.url:
        log("[错误] 未提供 webhook URL：请设 IFLYTEK_WEBHOOK_URL 环境变量或传 --url")
        return 2

    log(f"[通知] 工单 {args.issue} 缺 traceId → 通知创建人 {args.creator}")
    try:
        ok, raw = send(args.url, content)
    except Exception as e:
        log(f"[错误] webhook 调用失败：{e}")
        return 1

    log(f"[通知] 平台响应：{raw}")
    # 讯飞机器人成功一般返回 {"code":0,...}；非 0 视为发送失败
    try:
        code = json.loads(raw).get("code")
        if code not in (0, None):
            log(f"[警告] 平台返回 code={code}，可能未送达，请核对 webhook 配置")
            return 1
    except Exception:
        pass
    log("[通知] 已发送")
    return 0


if __name__ == "__main__":
    sys.exit(main())
