---
symptom: OCR 汉字识别成拉丁字母（如「工」识别为「I」）
root_cause: ocr-charset-detector-cjk-misjudged-as-latin-on-low-dpi
source_issues: [TEST-env-5752beba]
confidence: 0.3
first_seen: 2026-07-17
last_updated: 2026-07-21
status: candidate
tags: [引擎bug, OCR, 字符集判别, 易听说]
---

## 症状特征
- 用户报告：OCR 识别错误，汉字被识别成形近的拉丁字母（「工」→「I」）
- 返回结果 status=200 但 degraded=true（低置信度降级返回，未直接报错给用户）

## 根因分析
字符集判别器在低质量单字符输入下把 CJK 误判为 LATIN：
- 输入图像 dpi=72，远低于建议值 150（图像质量诱因）
- 单字符输入（charCount=1）+ 少笔画（3 笔），字形与拉丁字母高度相似
- 判别器在此条件下鲁棒性不足，输出 confidence=0.42 低于阈值 0.6

存在「引擎 / 用户」双重归因：引擎侧判别策略失效是主因，但用户侧低 dpi 拍摄是诱因。

## 日志信号
| 日志片段关键词 | 服务/环节 | 说明 |
|---|---|---|
| `图像预处理告警 dpi=72 低于建议值 150` | ocr-engine | 输入质量诱因，WARN 级 |
| `字符集判别异常 期望=CJK 实际=LATIN` | ocr-engine | 直接根因，ERROR 级 |
| `识别结果异常 expected=X actual=Y confidence=0.42 低于阈值 0.6` | ocr-engine | 结果异常确认，ERROR 级 |
| `返回低置信度结果 status=200 degraded=true` | gateway | 降级返回，用户侧表现 |

**检索姿势**：traceId 含 @，须用双引号短语检索 `traceId:"tencentyun@<uuid>"`。

## 证据链
- CLS 日志（ap-beijing / test-topic）traceId=tencentyun@5752beba-b94f-46ca-af74-514e7676c6cc
- 完整时间线（2026-07-17）：
  - 11:51:53 WARN dpi=72 告警
  - 11:52:13 ERROR 字符集判别 CJK→LATIN
  - 11:52:23 ERROR expected=工 actual=I confidence=0.42
  - 11:52:33 WARN 降级返回

## 修复方向
- 短期：字符集判别对单字符 + 低 dpi 输入增加 CJK 优先兜底；置信度低于阈值时提示用户提高拍摄清晰度
- 长期：引擎侧引入笔画结构特征辅助字符集判别，降低对 dpi 的敏感度

---

> ⚠️ 本条目来自**个人测试环境的 seed 数据**（跑通环境用），source_issues 标记为 TEST-env。
> 生产环境接入后，若遇到真实同类问题，用真实 OI 编号替换并提升 confidence。
> 本条目当前仅作**流程验证样例**，status=candidate，不代表已验证的生产失效模式。
