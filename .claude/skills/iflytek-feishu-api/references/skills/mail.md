---
name: iflytek-feishu-api:mail
description: "Mail 邮箱原子 API：邮件组的列表/创建/获取/修改。4 个脚本。"
---

# Mail 邮箱 API

> 覆盖邮件组 4 个 API，通过 Node SDK 直接调用。

## 获取邮件组列表
```bash
node scripts/mail/list_mailgroups.cjs
# 无需参数，自动处理分页
# 输出: { total: N, items: [{ mailgroup_id, email, name, ... }, ...] }
```

## 创建邮件组
```bash
node scripts/mail/create_mailgroup.cjs <<'EOF'
{
  "email": "dev-team@xfchat.iflytek.com",
  "name": "研发团队",
  "description": "研发部门邮件组",
  "who_can_send_mail": "ALL_INTERNAL_USERS"
}
EOF
```

## 获取邮件组信息
```bash
MAILGROUP_ID='xxxxxx' node scripts/mail/get_mailgroup.cjs
# 输出: { mailgroup_id, email, name, member_count, ... }
```

## 修改邮件组
```bash
MAILGROUP_ID='xxxxxx' node scripts/mail/patch_mailgroup.cjs <<'EOF'
{ "name": "新名称", "description": "更新描述" }
EOF
```
