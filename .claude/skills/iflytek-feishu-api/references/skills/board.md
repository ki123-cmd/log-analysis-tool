---
name: iflytek-feishu-api:board
description: "Board 画板原子 API：获取画板信息/节点/分享设置，新增节点，下载为图片。5 个脚本。"
---

# Board 画板 API

> 覆盖画板 5 个 API，通过 Node SDK 直接调用。

> ⚠️ **绘图需求请优先用 `scripts/docx/insert_mermaid_widget.cjs`（公式绘图组件）**，详见 `references/skills/docx.md`。本模块适用于：(1) 读取/编辑已有画板节点；(2) 多人协作的自由布局画布；(3) 超出 Mermaid 表达能力的复杂可视化。新建文档时不要主动建空白画板占位。

## 获取画板元数据
```bash
WHITEBOARD_ID='wbXXX' node scripts/board/get_whiteboard.cjs
# 输出: { whiteboard_id, name, create_time, ... }
```

## 获取画板节点
```bash
WHITEBOARD_ID='wbXXX' node scripts/board/list_nodes.cjs
# 输出: { nodes: [{ node_id, type, ... }, ...] }
```

## 新增画板节点
```bash
WHITEBOARD_ID='wbXXX' node scripts/board/create_node.cjs <<'EOF'
{ "type": "text", "data": { "text": "新增文本" } }
EOF
```

## 下载画板为图片
```bash
WHITEBOARD_ID='wbXXX' OUTPUT_PATH='./board.png' node scripts/board/download_as_image.cjs
# 将画板导出为图片并保存到指定路径
```

## 获取画板分享设置
```bash
WHITEBOARD_ID='wbXXX' node scripts/board/get_sharing.cjs
# 输出: { link_share_entity, ... }
```
