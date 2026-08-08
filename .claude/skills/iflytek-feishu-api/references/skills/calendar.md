---
name: iflytek-feishu-api:calendar
description: "日历原子 API：日历/日程/参与人/访问控制/忙闲/请假的完整 CRUD。23 个脚本覆盖全部日历 API。"
---

# 日历 API

> 覆盖日历全部 23 个 API，通过 Node SDK 直接调用。

## 日历管理 (8 API)

### 创建日历
```bash
node scripts/calendar/create_calendar.cjs <<'EOF'
{ "summary": "团队日历", "description": "研发团队共享日历" }
EOF
```

### 获取日历信息
```bash
CALENDAR_ID='feishu.cn_xxx' node scripts/calendar/get_calendar.cjs
```

### 获取日历列表
```bash
node scripts/calendar/list_calendars.cjs
# 自动处理分页
```

### 修改日历信息 (patch)
```bash
CALENDAR_ID='feishu.cn_xxx' node scripts/calendar/patch_calendar.cjs <<'EOF'
{ "summary": "新日历名", "description": "更新描述" }
EOF
```

### 删除日历
```bash
CALENDAR_ID='feishu.cn_xxx' node scripts/calendar/delete_calendar.cjs
```

### 搜索日历
```bash
QUERY='团队' node scripts/calendar/search_calendars.cjs
# 自动处理分页
```

### 订阅日历
```bash
CALENDAR_ID='feishu.cn_xxx' node scripts/calendar/subscribe_calendar.cjs
```

### 获取主日历
```bash
node scripts/calendar/get_primary_calendar.cjs
# 返回当前应用/用户的主日历信息
```

## 访问控制 (3 API)

### 创建访问控制
```bash
CALENDAR_ID='feishu.cn_xxx' node scripts/calendar/create_acl.cjs <<'EOF'
{ "role": "reader", "scope": { "type": "user", "user_id": "ou_xxx" } }
EOF
# role: "reader" | "writer" | "owner"
```

### 获取访问控制列表
```bash
CALENDAR_ID='feishu.cn_xxx' node scripts/calendar/list_acls.cjs
# 自动处理分页
```

### 删除访问控制
```bash
CALENDAR_ID='feishu.cn_xxx' ACL_ID='acl_xxx' node scripts/calendar/delete_acl.cjs
```

## 日程管理 (7 API)

### 创建日程
```bash
CALENDAR_ID='feishu.cn_xxx' node scripts/calendar/create_event.cjs <<'EOF'
{
  "summary": "周会",
  "start_time": { "timestamp": "1711785600" },
  "end_time": { "timestamp": "1711789200" },
  "description": "每周例会"
}
EOF
```

### 获取日程信息
```bash
CALENDAR_ID='feishu.cn_xxx' EVENT_ID='evt_xxx' node scripts/calendar/get_event.cjs
```

### 获取日程列表
```bash
CALENDAR_ID='feishu.cn_xxx' node scripts/calendar/list_events.cjs
# 自动处理分页
```

### 修改日程 (patch)
```bash
CALENDAR_ID='feishu.cn_xxx' EVENT_ID='evt_xxx' node scripts/calendar/patch_event.cjs <<'EOF'
{ "summary": "周会(改期)" }
EOF
```

### 删除日程
```bash
CALENDAR_ID='feishu.cn_xxx' EVENT_ID='evt_xxx' node scripts/calendar/delete_event.cjs
```

### 搜索日程
```bash
CALENDAR_ID='feishu.cn_xxx' node scripts/calendar/search_events.cjs <<'EOF'
{ "query": "周会" }
EOF
# 自动处理分页
```

### 回复日程邀请
```bash
CALENDAR_ID='feishu.cn_xxx' EVENT_ID='evt_xxx' node scripts/calendar/reply_event.cjs <<'EOF'
{ "rsvp_status": "accept" }
EOF
# rsvp_status: "accept" | "decline" | "tentative"
```

## 参与人 (3 API)

### 添加日程参与人
```bash
CALENDAR_ID='feishu.cn_xxx' EVENT_ID='evt_xxx' node scripts/calendar/create_attendees.cjs <<'EOF'
{ "attendees": [{ "type": "user", "user_id": "ou_xxx" }] }
EOF
```

### 获取参与人列表
```bash
CALENDAR_ID='feishu.cn_xxx' EVENT_ID='evt_xxx' node scripts/calendar/list_attendees.cjs
# 自动处理分页
```

### 批量删除参与人
```bash
CALENDAR_ID='feishu.cn_xxx' EVENT_ID='evt_xxx' node scripts/calendar/delete_attendees.cjs <<'EOF'
{ "attendee_ids": ["ou_xxx", "ou_yyy"] }
EOF
```

## 忙闲与请假 (2 API)

### 查询忙闲信息
```bash
node scripts/calendar/list_freebusy.cjs <<'EOF'
{
  "time_min": "1711699200",
  "time_max": "1711785600",
  "user_id": "ou_xxx"
}
EOF
```

### 创建请假日程
```bash
node scripts/calendar/create_timeoff.cjs <<'EOF'
{
  "user_id": "ou_xxx",
  "timezone": "Asia/Shanghai",
  "start_time": "1711699200",
  "end_time": "1711785600",
  "title": "年假"
}
EOF
```

## 注意事项

1. **时间格式**: 时间统一使用 Unix 时间戳（秒），以字符串形式传入，如 `"1711785600"`
2. **CALENDAR_ID**: 主日历可通过 `get_primary_calendar.cjs` 获取，也可直接用 `"primary"` 作为 CALENDAR_ID
3. **分页**: list/search 类接口自动处理分页，返回全量结果
4. **ACL role**: 访问控制角色为 `reader`（只读）、`writer`（可编辑）、`owner`（所有者）
5. **rsvp_status**: 日程回复状态为 `accept`（接受）、`decline`（拒绝）、`tentative`（待定）
