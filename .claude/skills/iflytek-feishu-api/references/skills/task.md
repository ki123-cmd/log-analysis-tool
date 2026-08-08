---
name: iflytek-feishu-api:task
description: "Task 任务管理原子 API：任务/子任务/清单/评论/附件/自定义字段的完整 CRUD。25 个脚本覆盖全部任务 API。"
---

# Task 任务管理 API

> 覆盖任务 v2 全部 25 个 API，通过 Node SDK 直接调用。

## 任务 (6 API)

### 创建任务
```bash
node scripts/task/create_task.cjs <<'EOF'
{ "summary": "完成方案设计", "description": "详细描述..." }
EOF
```

### 获取任务详情
```bash
TASK_GUID='d300a75f-c56a-4be9-80d6-XXX' node scripts/task/get_task.cjs
```

### 更新任务
```bash
TASK_GUID='d300a75f-XXX' node scripts/task/patch_task.cjs <<'EOF'
{ "summary": "新标题", "due": { "timestamp": "1711785600" } }
EOF
```

### 删除任务
```bash
TASK_GUID='d300a75f-XXX' node scripts/task/delete_task.cjs
```

### 列取任务列表
```bash
node scripts/task/list_tasks.cjs
# 自动处理分页，输出: { total: N, items: [...] }
```

### 添加任务成员
```bash
TASK_GUID='d300a75f-XXX' node scripts/task/add_task_members.cjs <<'EOF'
{ "members": [{"id": "ou_xxx", "role": "assignee"}] }
EOF
```

## 子任务 (4 API)

### 创建子任务
```bash
TASK_GUID='d300a75f-XXX' node scripts/task/create_subtask.cjs <<'EOF'
{ "summary": "子任务标题" }
EOF
```

### 获取子任务列表
```bash
TASK_GUID='d300a75f-XXX' node scripts/task/list_subtasks.cjs
# 自动处理分页
```

### 更新子任务
```bash
TASK_GUID='d300a75f-XXX' SUBTASK_GUID='e400b86g-XXX' node scripts/task/patch_subtask.cjs <<'EOF'
{ ... }
EOF
```

### 删除子任务
```bash
TASK_GUID='d300a75f-XXX' SUBTASK_GUID='e400b86g-XXX' node scripts/task/delete_subtask.cjs
```

## 清单 (5 API)

### 创建清单
```bash
node scripts/task/create_tasklist.cjs <<'EOF'
{ "name": "Q2 迭代清单" }
EOF
```

### 获取清单详情
```bash
TASKLIST_GUID='f500c97h-XXX' node scripts/task/get_tasklist.cjs
```

### 更新清单
```bash
TASKLIST_GUID='f500c97h-XXX' node scripts/task/patch_tasklist.cjs <<'EOF'
{ "name": "Q2 迭代清单(已更新)" }
EOF
```

### 删除清单
```bash
TASKLIST_GUID='f500c97h-XXX' node scripts/task/delete_tasklist.cjs
```

### 列取清单
```bash
node scripts/task/list_tasklists.cjs
# 自动处理分页
```

## 评论 (4 API)

### 创建评论
```bash
node scripts/task/create_task_comment.cjs <<'EOF'
{ "content": "评论内容", "resource_type": "task", "resource_id": "d300a75f-XXX" }
EOF
```

### 获取评论
```bash
COMMENT_ID='7012345678' node scripts/task/get_task_comment.cjs
```

### 更新评论
```bash
COMMENT_ID='7012345678' node scripts/task/update_task_comment.cjs <<'EOF'
{ "content": "修改后的评论" }
EOF
```

### 删除评论
```bash
COMMENT_ID='7012345678' node scripts/task/delete_task_comment.cjs
```

## 附件 (3 API)

### 上传附件
```bash
FILE_PATH='./design.pdf' TASK_GUID='d300a75f-XXX' node scripts/task/upload_attachment.cjs
# 自动提取文件名
```

### 获取附件列表
```bash
node scripts/task/list_attachments.cjs
# 可选: 通过 stdin 传入过滤条件
# { "resource_type": "task", "resource_id": "d300a75f-XXX" }
```

### 删除附件
```bash
ATTACHMENT_GUID='g600d08i-XXX' node scripts/task/delete_attachment.cjs
```

## 自定义字段与分组 (3 API)

### 创建自定义字段
```bash
node scripts/task/create_custom_field.cjs <<'EOF'
{ "name": "优先级", "type": "single_select", "options": [...] }
EOF
```

### 获取自定义字段
```bash
CUSTOM_FIELD_GUID='h700e19j-XXX' node scripts/task/get_custom_field.cjs
```

### 创建自定义分组
```bash
node scripts/task/create_section.cjs <<'EOF'
{ "name": "本周重点", "resource_type": "tasklist", "resource_id": "f500c97h-XXX" }
EOF
```
