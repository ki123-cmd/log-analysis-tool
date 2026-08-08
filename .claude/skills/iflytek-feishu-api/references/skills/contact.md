---
name: iflytek-feishu-api:contact
description: "通讯录原子 API：用户/部门/用户组/单位/自定义属性的完整 CRUD。28 个脚本覆盖全部通讯录 API。"
---

# 通讯录 API

> 覆盖通讯录全部 28 个 API，通过 Node SDK 直接调用。

## 用户管理 (8 API)

### 创建用户
```bash
node scripts/contact/create_user.cjs <<'EOF'
{ "name": "张三", "department_ids": ["od-xxx"], "mobile": "+8613800000000" }
EOF
```

### 获取单个用户
```bash
USER_ID='ou_xxx' node scripts/contact/get_user.cjs
# 可选: USER_ID_TYPE='open_id' (默认) | 'union_id' | 'user_id'
```

### 修改用户部分信息 (patch)
```bash
USER_ID='ou_xxx' node scripts/contact/patch_user.cjs <<'EOF'
{ "name": "李四" }
EOF
# 只传需要修改的字段
```

### 更新用户所有信息 (update)
```bash
USER_ID='ou_xxx' node scripts/contact/update_user.cjs <<'EOF'
{ ... }
EOF
# 需包含用户全部字段，未传字段会被置空
```

### 删除用户
```bash
USER_ID='ou_xxx' node scripts/contact/delete_user.cjs
```

### 获取用户列表
```bash
node scripts/contact/list_users.cjs
# 可选: DEPARTMENT_ID='od-xxx' (默认 '0' = 根部门)
# 自动处理分页
```

### 通过邮箱/手机号批量获取用户 ID
```bash
node scripts/contact/batch_get_user_id.cjs <<'EOF'
{ "emails": ["a@example.com"], "mobiles": ["+8613800000000"] }
EOF
```

### 批量获取用户信息
```bash
node scripts/contact/batch_get_users.cjs <<'EOF'
{ "user_ids": ["ou_xxx", "ou_yyy"] }
EOF
```

## 部门管理 (8 API)

### 创建部门
```bash
node scripts/contact/create_department.cjs <<'EOF'
{ "name": "研发部", "parent_department_id": "0" }
EOF
```

### 获取部门信息
```bash
DEPARTMENT_ID='od-xxx' node scripts/contact/get_department.cjs
```

### 修改部门部分信息 (patch)
```bash
DEPARTMENT_ID='od-xxx' node scripts/contact/patch_department.cjs <<'EOF'
{ "name": "新部门名" }
EOF
```

### 更新部门所有信息 (update)
```bash
DEPARTMENT_ID='od-xxx' node scripts/contact/update_department.cjs <<'EOF'
{ ... }
EOF
```

### 删除部门
```bash
DEPARTMENT_ID='od-xxx' node scripts/contact/delete_department.cjs
```

### 获取子部门列表
```bash
DEPARTMENT_ID='od-xxx' node scripts/contact/list_department_children.cjs
# 自动处理分页
```

### 获取部门下用户列表
```bash
DEPARTMENT_ID='od-xxx' node scripts/contact/find_users_by_department.cjs
# 自动处理分页
```

### 搜索部门
```bash
QUERY='研发' node scripts/contact/search_departments.cjs
# 自动处理分页
```

## 用户组 (6 API)

### 创建用户组
```bash
node scripts/contact/create_group.cjs <<'EOF'
{ "name": "项目组A", "description": "项目A成员" }
EOF
```

### 获取用户组信息
```bash
GROUP_ID='g_xxx' node scripts/contact/get_group.cjs
```

### 修改用户组 (patch)
```bash
GROUP_ID='g_xxx' node scripts/contact/patch_group.cjs <<'EOF'
{ "name": "新组名" }
EOF
```

### 删除用户组
```bash
GROUP_ID='g_xxx' node scripts/contact/delete_group.cjs
```

### 获取用户组列表
```bash
node scripts/contact/list_groups.cjs
# 自动处理分页
```

### 获取用户组成员列表
```bash
GROUP_ID='g_xxx' node scripts/contact/list_group_members.cjs
# 自动处理分页
```

## 单位管理 (5 API)

### 创建单位
```bash
node scripts/contact/create_unit.cjs <<'EOF'
{ "name": "合肥总部", "unit_type": "store" }
EOF
```

### 获取单位信息
```bash
UNIT_ID='unit_xxx' node scripts/contact/get_unit.cjs
```

### 修改单位信息 (patch)
```bash
UNIT_ID='unit_xxx' node scripts/contact/patch_unit.cjs <<'EOF'
{ "name": "新单位名" }
EOF
```

### 删除单位
```bash
UNIT_ID='unit_xxx' node scripts/contact/delete_unit.cjs
```

### 获取单位列表
```bash
node scripts/contact/list_units.cjs
# 自动处理分页
```

## 自定义属性 (1 API)

### 获取自定义字段列表
```bash
node scripts/contact/list_custom_attrs.cjs
# 自动处理分页
```

## 注意事项

1. **user_id_type**: 默认为 `open_id`，可通过 `USER_ID_TYPE` 环境变量切换为 `union_id` 或 `user_id`
2. **department_id_type**: 默认为 `open_department_id`
3. **根部门 ID**: 根部门的 department_id 为 `"0"`
4. **patch vs update**: `patch` 只修改传入的字段，`update` 会用传入数据整体覆盖（未传字段置空）
5. **分页**: list/search 类接口自动处理分页，返回全量结果
6. **按姓名反查 user_id 在 i讯飞实例多数情况下不可用**: 应用的"通讯录可见范围"通常很窄，`contact.v3.user.find` / `search.v1.user.create` 等接口大概率返回 `41050`（可见范围不含目标用户），且 SDK 暴露的 `find` 接口在 i讯飞实例返回 undefined。**不要为此新写 search 脚本**——评论/消息作者的姓名识别请通过上下文判断，或直接让用户提供 open_id 与姓名的映射。
