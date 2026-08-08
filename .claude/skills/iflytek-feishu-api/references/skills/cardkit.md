---
name: iflytek-feishu-api:cardkit
description: "CardKit 消息卡片原子 API：卡片和组件的创建/获取/更新。5 个脚本。"
---

# CardKit 消息卡片 API

> 覆盖消息卡片 5 个 API，通过 Node SDK 直接调用。

## 创建卡片
```bash
node scripts/cardkit/create_card.cjs <<'EOF'
{ "type": "card_json", "data": { "config": {...}, "elements": [...] } }
EOF
# 输出: { card_id, ... }
```

## 获取卡片
```bash
CARD_ID='7012345678' node scripts/cardkit/get_card.cjs
# 输出: { card_id, type, data, ... }
```

## 更新卡片
```bash
CARD_ID='7012345678' node scripts/cardkit/update_card.cjs <<'EOF'
{ "type": "card_json", "data": { "config": {...}, "elements": [...] } }
EOF
```

## 获取组件内容
```bash
CARD_ID='7012345678' ELEMENT_ID='el_xxx' node scripts/cardkit/get_element.cjs
# 输出: 组件 JSON 定义
```

## 更新组件
```bash
CARD_ID='7012345678' ELEMENT_ID='el_xxx' node scripts/cardkit/patch_element.cjs <<'EOF'
{ "content": "更新后的内容" }
EOF
```
