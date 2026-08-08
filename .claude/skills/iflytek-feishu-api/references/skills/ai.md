---
name: iflytek-feishu-api:ai
description: "AI 能力原子 API：语音识别/文本翻译/语种检测/图片 OCR。4 个脚本。"
---

# AI 能力 API

> 覆盖 AI 能力 4 个 API，通过 Node SDK 直接调用。所有脚本均通过 stdin 传参。

## 语音识别
```bash
node scripts/ai/file_recognize.cjs <<'EOF'
{
  "speech": { "speech": "<base64编码的音频数据>" },
  "config": { "engine_type": "16k_auto" }
}
EOF
```

## 文本翻译
```bash
node scripts/ai/translate_text.cjs <<'EOF'
{
  "source_language": "zh",
  "text": "你好世界",
  "target_language": "en",
  "glossary": []
}
EOF
# glossary 可选
```

## 语种检测
```bash
node scripts/ai/detect_language.cjs <<'EOF'
{ "text": "Hello world" }
EOF
# 输出: { language: "en", ... }
```

## 图片 OCR
```bash
node scripts/ai/ocr_image.cjs <<'EOF'
{ "image": "<base64编码的图片数据>" }
EOF
# 输出: { text_list: ["识别出的文字", ...] }
```
