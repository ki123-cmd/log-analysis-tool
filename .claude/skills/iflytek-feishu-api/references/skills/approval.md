---
name: iflytek-feishu-api:approval
description: "审批原子 API：审批定义/实例/任务/评论/三方审批/文件的完整操作。25 个脚本覆盖全部审批 API。"
---

# 审批 API

> 覆盖审批全部 25 个 API，通过 Node SDK 直接调用。

## 审批定义 (4 API)

### 获取审批定义详情
```bash
APPROVAL_CODE='approval_xxx' node scripts/approval/get_approval.cjs
# 返回审批定义的表单、流程节点等详细信息
```

### 创建审批定义
```bash
node scripts/approval/create_approval.cjs <<'EOF'
{
  "approval_name": "出差申请",
  "form": { "form_content": "[{\"id\":\"widget1\",\"type\":\"input\",\"name\":\"出差事由\"}]" },
  "node_list": [...]
}
EOF
```

### 订阅审批事件
```bash
APPROVAL_CODE='approval_xxx' node scripts/approval/subscribe_approval.cjs
# 订阅后可接收审批实例状态变更事件
```

### 取消订阅审批事件
```bash
APPROVAL_CODE='approval_xxx' node scripts/approval/unsubscribe_approval.cjs
```

## 审批实例 (7 API)

### 创建审批实例
```bash
node scripts/approval/create_instance.cjs <<'EOF'
{
  "approval_code": "approval_xxx",
  "user_id": "ou_xxx",
  "form": "[{\"id\":\"widget1\",\"type\":\"input\",\"value\":\"客户拜访\"}]"
}
EOF
```

### 获取审批实例详情
```bash
INSTANCE_ID='instance_xxx' node scripts/approval/get_instance.cjs
```

### 获取审批实例列表
```bash
APPROVAL_CODE='approval_xxx' node scripts/approval/list_instances.cjs
# 自动处理分页，返回 { total, items }
```

### 撤回审批实例
```bash
node scripts/approval/cancel_instance.cjs <<'EOF'
{ "approval_code": "approval_xxx", "instance_code": "instance_xxx", "user_id": "ou_xxx" }
EOF
```

### 审批实例抄送
```bash
node scripts/approval/cc_instance.cjs <<'EOF'
{
  "approval_code": "approval_xxx",
  "instance_code": "instance_xxx",
  "user_ids": ["ou_xxx", "ou_yyy"],
  "comment": "请知悉"
}
EOF
```

### 批量获取审批实例 ID
```bash
node scripts/approval/query_instances.cjs <<'EOF'
{ "user_id": "ou_xxx", "approval_code": "approval_xxx" }
EOF
```

### 搜索审批实例
```bash
node scripts/approval/search_instances.cjs <<'EOF'
{ "user_id": "ou_xxx", "approval_code": "approval_xxx" }
EOF
```

## 审批任务 (6 API)

### 同意审批任务
```bash
node scripts/approval/approve_task.cjs <<'EOF'
{
  "approval_code": "approval_xxx",
  "instance_code": "instance_xxx",
  "user_id": "ou_xxx",
  "task_id": "task_xxx",
  "comment": "同意"
}
EOF
```

### 拒绝审批任务
```bash
node scripts/approval/reject_task.cjs <<'EOF'
{
  "approval_code": "approval_xxx",
  "instance_code": "instance_xxx",
  "user_id": "ou_xxx",
  "task_id": "task_xxx",
  "comment": "不符合条件"
}
EOF
```

### 转交审批任务
```bash
node scripts/approval/transfer_task.cjs <<'EOF'
{
  "approval_code": "approval_xxx",
  "instance_code": "instance_xxx",
  "user_id": "ou_xxx",
  "task_id": "task_xxx",
  "transfer_user_id": "ou_yyy",
  "comment": "转交处理"
}
EOF
```

### 退回审批任务
```bash
node scripts/approval/rollback_task.cjs <<'EOF'
{
  "approval_code": "approval_xxx",
  "instance_code": "instance_xxx",
  "user_id": "ou_xxx",
  "task_id": "task_xxx",
  "reason": "信息不全，请补充"
}
EOF
```

### 重新提交审批任务
```bash
node scripts/approval/resubmit_task.cjs <<'EOF'
{
  "approval_code": "approval_xxx",
  "instance_code": "instance_xxx",
  "user_id": "ou_xxx",
  "task_id": "task_xxx",
  "form": "[{\"id\":\"widget1\",\"type\":\"input\",\"value\":\"更新后的内容\"}]"
}
EOF
```

### 查询用户的审批任务列表
```bash
node scripts/approval/query_tasks.cjs <<'EOF'
{ "user_id": "ou_xxx" }
EOF
# 自动处理分页，返回 { total, items }
```

## 审批评论 (4 API)

### 创建审批实例评论
```bash
INSTANCE_ID='instance_xxx' node scripts/approval/create_comment.cjs <<'EOF'
{ "content": "请尽快处理" }
EOF
```

### 获取审批实例评论列表
```bash
INSTANCE_ID='instance_xxx' node scripts/approval/list_comments.cjs
# 自动处理分页，返回 { total, items }
```

### 删除单条评论
```bash
INSTANCE_ID='instance_xxx' COMMENT_ID='comment_xxx' node scripts/approval/delete_comment.cjs
```

### 清空实例所有评论
```bash
INSTANCE_ID='instance_xxx' node scripts/approval/remove_comments.cjs
```

## 三方审批 (3 API)

### 创建三方审批定义
```bash
node scripts/approval/create_external_approval.cjs <<'EOF'
{
  "approval_name": "外部系统审批",
  "approval_code": "ext_approval_xxx",
  "group_code": "ext_group_xxx"
}
EOF
```

### 同步三方审批实例
```bash
node scripts/approval/create_external_instance.cjs <<'EOF'
{
  "approval_code": "ext_approval_xxx",
  "status": "PENDING",
  "extra": "...",
  "instance_id": "ext_inst_xxx",
  "links": { "pc_link": "https://...", "mobile_link": "https://..." }
}
EOF
```

### 校验三方审批实例
```bash
node scripts/approval/check_external_instance.cjs <<'EOF'
{ "instance_ids": ["ext_inst_xxx", "ext_inst_yyy"] }
EOF
```

## 文件 (1 API)

### 上传审批附件
```bash
FILE_PATH='/path/to/file.pdf' FILE_NAME='合同.pdf' node scripts/approval/upload_approval_file.cjs
# 返回 file_code，可在创建审批实例时作为附件引用
```

## 注意事项

1. **核心三要素**: 大部分任务/实例操作的 stdin JSON 需包含 `approval_code`、`instance_code`、`user_id`
2. **task_id**: 同意/拒绝/转交/退回/重新提交操作还需要 `task_id`，可通过 `query_tasks.cjs` 获取
3. **form 格式**: 创建实例和重新提交时，`form` 字段为 JSON 字符串（非对象），需按审批定义的控件结构填写
4. **分页**: list/query 类接口自动处理分页，返回全量结果
5. **三方审批**: 用于将外部系统的审批流同步到 i讯飞审批中心展示，非原生审批流程
6. **文件上传**: `upload_approval_file.cjs` 返回的 `file_code` 可在表单的附件控件中引用
