---
name: iflytek-feishu-api:wiki
description: "知识库管理：知识空间 CRUD、空间成员、节点管理、搜索。13 个脚本。"
---

# Wiki 知识库

## 认证模式

- 所有脚本均支持 `IFLYTEK_AUTH_MODE=tenant|user|auto`。
- 访问“仅当前用户可见”的知识空间、私有节点或个人收藏内容时，优先尝试 `IFLYTEK_AUTH_MODE='user'`。
- 若默认 `tenant` 模式访问失败，再切到 `user` 成功，通常说明该资源权限属于当前登录用户而非应用身份。
- 若要长期复用本地用户 token，可在 `config.json` 中开启 `userAuthExtension=true`，并将 `defaultAuthMode` 设为 `auto`。

示例：

```bash
IFLYTEK_AUTH_MODE='user' node scripts/wiki/list_spaces.cjs
```

## 知识空间

```bash
# 获取知识空间列表
node scripts/wiki/list_spaces.cjs

# 获取空间信息
SPACE_ID='7479977571887612789' node scripts/wiki/get_space.cjs

# 创建知识空间
node scripts/wiki/create_space.cjs <<'EOF'
{ "name": "新知识库", "description": "..." }
EOF
```

## 空间成员

```bash
# 获取空间成员列表
SPACE_ID='7479977571887612789' node scripts/wiki/list_space_members.cjs

# 添加成员
SPACE_ID='xxx' node scripts/wiki/add_space_member.cjs <<'EOF'
{ "member_type": "email", "member_id": "user@iflytek.com", "member_role": "admin" }
EOF

# 删除成员
SPACE_ID='xxx' MEMBER_ID='xxx' node scripts/wiki/delete_space_member.cjs

# 更新空间设置
SPACE_ID='xxx' node scripts/wiki/update_space_setting.cjs <<'EOF'
{ ... }
EOF
```

## 节点操作

```bash
# 创建节点
SPACE_ID='xxx' node scripts/wiki/create_node.cjs <<'EOF'
{ "obj_type": "docx", "parent_node_token": "xxx", "title": "新文档" }
EOF

# 获取节点信息
TOKEN='wikcnXXX' node scripts/wiki/get_node.cjs

# 获取子节点列表
SPACE_ID='xxx' node scripts/wiki/list_nodes.cjs
# 可选: PARENT_NODE_TOKEN='xxx' 指定父节点

# 移动节点
SPACE_ID='xxx' NODE_TOKEN='wikcnXXX' node scripts/wiki/move_node.cjs <<'EOF'
{ ... }
EOF

# 搜索节点
node scripts/wiki/search_nodes.cjs <<'EOF'
{ ... }
EOF

# 获取异步任务结果
TASK_ID='xxx' node scripts/wiki/get_task.cjs
```

## 注意事项

- `SPACE_ID` 必须是数字 ID（如 `7479977571887612789`），不是 node_token
- `member_role` 可选值：admin, member, viewer
