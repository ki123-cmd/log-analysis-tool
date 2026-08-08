---
name: iflytek-feishu-api:bitable
description: "Bitable 多维表格原子 API：应用/数据表/字段/记录/视图/仪表盘/表单的完整 CRUD。32 个脚本覆盖全部多维表格 API。"
---

# Bitable 多维表格 API

> 覆盖多维表格全部 32 个 API，通过 Node SDK 直接调用。

**认证模式**：全部脚本在调用 `client.bitable.*` 时均按 `IFLYTEK_AUTH_MODE` 解析第二参数，默认 **`tenant`**；`create_app.cjs` 内对 Drive 权限接口同样遵循该模式。访问无应用权限的多维表格时，请显式使用 **`IFLYTEK_AUTH_MODE=user`**；若希望本地有 token 就自动带上，可配 `defaultAuthMode: "auto"` 或临时设 **`IFLYTEK_AUTH_MODE=auto`**。`auto` 仍需 `userAuthExtension: true` 才会读取本地 token。用户权限 scope 请在 `config.oauthScope` 中包含 `bitable:app`（或只读 `bitable:app:readonly`，以开放平台实际 scope 名为准）并完成用户 OAuth。

## 应用 (4 API)

```bash
# 创建多维表格 (可选 FOLDER_TOKEN='fldcnXXX'; 未传则回落到 config.defaultFolderToken, 仍空则落根目录)
APP_NAME='测试表格' node scripts/bitable/create_app.cjs

# 获取元数据
APP_TOKEN='basXXX' node scripts/bitable/get_app.cjs

# 更新元数据
APP_TOKEN='basXXX' APP_NAME='新名称' node scripts/bitable/update_app.cjs

# 复制多维表格 (可选 FOLDER_TOKEN; 未传则回落到 config.defaultFolderToken, 仍空则与源同级)
APP_TOKEN='basXXX' APP_NAME='副本' node scripts/bitable/copy_app.cjs
```

## 数据表 (5 API)

```bash
# 新增数据表（带字段定义）
APP_TOKEN='basXXX' node scripts/bitable/create_table.cjs <<'EOF'
{ "table": { "name": "表名", "fields": [{"field_name": "名称", "type": 1}] } }
EOF

# 列出数据表
APP_TOKEN='basXXX' node scripts/bitable/list_tables.cjs

# 删除数据表
APP_TOKEN='basXXX' TABLE_ID='tblXXX' node scripts/bitable/delete_table.cjs

# 批量新增
APP_TOKEN='basXXX' node scripts/bitable/batch_create_tables.cjs <<'EOF'
{ ... }
EOF

# 批量删除
APP_TOKEN='basXXX' node scripts/bitable/batch_delete_tables.cjs <<'EOF'
{ ... }
EOF
```

## 字段 (4 API)

```bash
# 新增字段
APP_TOKEN='basXXX' TABLE_ID='tblXXX' node scripts/bitable/create_field.cjs <<'EOF'
{ "field_name": "状态", "type": 3, "property": { "options": [{"name":"待处理"},{"name":"已完成"}] } }
EOF

# 列出字段
APP_TOKEN='basXXX' TABLE_ID='tblXXX' node scripts/bitable/list_fields.cjs

# 更新字段
APP_TOKEN='basXXX' TABLE_ID='tblXXX' FIELD_ID='fldXXX' node scripts/bitable/update_field.cjs <<'EOF'
{ ... }
EOF

# 删除字段
APP_TOKEN='basXXX' TABLE_ID='tblXXX' FIELD_ID='fldXXX' node scripts/bitable/delete_field.cjs
```

## 记录 (8 API)

```bash
# 新增单条记录
APP_TOKEN='basXXX' TABLE_ID='tblXXX' node scripts/bitable/create_record.cjs <<'EOF'
{ "fields": { "名称": "测试", "数量": 42 } }
EOF

# 查询记录（支持过滤/排序/分页）
APP_TOKEN='basXXX' TABLE_ID='tblXXX' node scripts/bitable/search_records.cjs <<'EOF'
{
  "filter": { "conjunction": "and", "conditions": [{"field_name":"状态","operator":"is","value":["待处理"]}] },
  "sort": [{"field_name":"创建时间","desc":true}],
  "page_size": 20
}
EOF

# 更新单条记录
APP_TOKEN='basXXX' TABLE_ID='tblXXX' RECORD_ID='recXXX' node scripts/bitable/update_record.cjs <<'EOF'
{ ... }
EOF

# 删除单条记录
APP_TOKEN='basXXX' TABLE_ID='tblXXX' RECORD_ID='recXXX' node scripts/bitable/delete_record.cjs

# 批量新增（最多 500 条/次）
APP_TOKEN='basXXX' TABLE_ID='tblXXX' node scripts/bitable/batch_create_records.cjs <<'EOF'
{ "records": [{"fields":{"名称":"A"}}, {"fields":{"名称":"B"}}] }
EOF

# 批量更新
APP_TOKEN='basXXX' TABLE_ID='tblXXX' node scripts/bitable/batch_update_records.cjs <<'EOF'
{ ... }
EOF

# 批量获取
APP_TOKEN='basXXX' TABLE_ID='tblXXX' node scripts/bitable/batch_get_records.cjs <<'EOF'
{ "record_ids": ["recXXX", "recYYY"] }
EOF

# 批量删除
APP_TOKEN='basXXX' TABLE_ID='tblXXX' node scripts/bitable/batch_delete_records.cjs <<'EOF'
{ ... }
EOF
```

## 视图 (5 API)

```bash
# 新增视图
APP_TOKEN='basXXX' TABLE_ID='tblXXX' node scripts/bitable/create_view.cjs <<'EOF'
{ "view_name": "看板视图", "view_type": "kanban" }
EOF

# 列出视图
APP_TOKEN='basXXX' TABLE_ID='tblXXX' node scripts/bitable/list_views.cjs

# 查询视图
APP_TOKEN='basXXX' TABLE_ID='tblXXX' VIEW_ID='vewXXX' node scripts/bitable/get_view.cjs

# 更新视图
APP_TOKEN='basXXX' TABLE_ID='tblXXX' VIEW_ID='vewXXX' node scripts/bitable/update_view.cjs <<'EOF'
{ ... }
EOF

# 删除视图
APP_TOKEN='basXXX' TABLE_ID='tblXXX' VIEW_ID='vewXXX' node scripts/bitable/delete_view.cjs
```

## 仪表盘 (2 API)

```bash
# 列出仪表盘
APP_TOKEN='basXXX' node scripts/bitable/list_dashboards.cjs

# 复制仪表盘
APP_TOKEN='basXXX' BLOCK_ID='blkXXX' node scripts/bitable/copy_dashboard.cjs <<'EOF'
{ ... }
EOF
```

## 表单 (4 API)

```bash
# 获取表单
APP_TOKEN='basXXX' TABLE_ID='tblXXX' node scripts/bitable/get_form.cjs

# 更新表单
APP_TOKEN='basXXX' TABLE_ID='tblXXX' node scripts/bitable/update_form.cjs <<'EOF'
{ ... }
EOF

# 列出表单字段
APP_TOKEN='basXXX' TABLE_ID='tblXXX' FORM_ID='frmXXX' node scripts/bitable/list_form_fields.cjs

# 更新表单字段
APP_TOKEN='basXXX' TABLE_ID='tblXXX' FORM_ID='frmXXX' FIELD_ID='fldXXX' node scripts/bitable/update_form_field.cjs <<'EOF'
{ ... }
EOF
```

## 字段类型速查

| type | 名称 | 写入格式 |
|------|------|---------|
| 1 | 多行文本 | `"string"` |
| 2 | 数字 | `42` |
| 3 | 单选 | `"选项名"` |
| 4 | 多选 | `["A", "B"]` |
| 5 | 日期 | `1711785600000` (ms timestamp) |
| 7 | 复选框 | `true/false` |
| 11 | 人员 | `[{"id": "ou_xxx"}]` |
| 15 | 超链接 | `{"text": "显示", "link": "https://..."}` |
| 17 | 附件 | `[{"file_token": "xxx"}]` |

详见 `references/bitable-field-types.md`
