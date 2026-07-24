# Mock Retriever（③ 日志检索占位）

离线/演示时用此 mock 返回逼真的模拟日志，让 ④→⑤ 后半链能无网络跑通。
**数据是假的，流程是真的。**

Mock Retriever 用于离线演示或测试后半链（④ 分析 + ⑤ 回写），无需真实网络访问。生产默认使用 `scripts/baize_query.py`（白泽 Playwright），备查选项有旧 CLS 检索页。

## 契约
```
输入: { traceId, timeWindow: {from, to}, ...其他线索 }
输出: 归一化日志记录[]，每条 = { time, level, service, message, raw }
```

## 样例返回（照易听说 51198「英文评测录音判定漏读」编造）

```json
[
  {
    "time": "2026-07-15 10:21:19.728",
    "level": "INFO",
    "service": "ise-gateway",
    "message": "recv eval request trace=tencentyun@c140916f-ecb0-4b73-a8c7-6309582f00ab audio=public_2ABDED3C.mp3 duration=6.2s",
    "raw": "..."
  },
  {
    "time": "2026-07-15 10:21:20.104",
    "level": "INFO",
    "service": "ise-engine",
    "message": "read_word decode ok tokens=12 audio_energy=normal vad_segments=5",
    "raw": "..."
  },
  {
    "time": "2026-07-15 10:21:20.336",
    "level": "WARN",
    "service": "ise-engine",
    "message": "word-level score saturation: total=5.0 but phone_detail has perr_msg=1 on token[0]; missing-read not penalized",
    "raw": "..."
  },
  {
    "time": "2026-07-15 10:21:20.512",
    "level": "INFO",
    "service": "ise-gateway",
    "message": "resp score=87.59 trace=tencentyun@c140916f-ecb0-4b73-a8c7-6309582f00ab",
    "raw": "..."
  }
]
```

## 用途说明
- 让 ④ 能真实做四段式：症状（判定漏读）→ 证据（WARN 那条 score saturation）→ 根因（词级评分饱和未惩罚漏读）→ 修复方向（引擎侧重标定阈值）。
- 让 ⑤ 能真实回写：预填 问题归属=引擎问题[高]、问题分类=研发质量问题[中]、根本原因=排期修复[低]。

## 真实实现落地时
- 新增 `cls_retriever.*`，遵守 `references/log-retrieval.md` 的检索硬规则（DescribeIndex / Sort=asc / 保留期 / 空结果归因）。
- 保持相同的输入输出契约，④ 无需改动。
