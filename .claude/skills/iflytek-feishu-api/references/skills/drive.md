---
name: iflytek-feishu-api:drive
description: "云空间与权限管理：文件/文件夹 CRUD、上传下载、导出、素材管理、协作者权限、所有者转移。26 个脚本。"
---

# Drive 云空间与权限

## 认证模式

- 所有脚本均支持 `IFLYTEK_AUTH_MODE=tenant|user|auto`。
- 访问“仅当前用户可见”的云盘文件、个人目录、私人素材时，优先尝试 `IFLYTEK_AUTH_MODE='user'`。
- `auto` 依赖 `config.json` 中 `userAuthExtension=true`，以及已完成 `references/skills/auth.md` 的 OAuth 闭环。

示例：

```bash
IFLYTEK_AUTH_MODE='user' FOLDER_TOKEN='fldcnXXX' node scripts/drive/list_files.cjs
```

## 文件与文件夹

```bash
# 列出文件（根目录）
node scripts/drive/list_files.cjs

# 列出指定文件夹
FOLDER_TOKEN='fldcnXXX' node scripts/drive/list_files.cjs

# 获取「我的空间」根目录元数据 (id/token/user_id)
IFLYTEK_AUTH_MODE='user' node scripts/drive/get_root_folder_meta.cjs

# 获取指定文件夹元数据 (id/name/token/parent_id/own_uid/create_uid)
# 未传 FOLDER_TOKEN 时回落到 config.defaultFolderToken；二者均空报错
FOLDER_TOKEN='fldcnXXX' node scripts/drive/get_folder_meta.cjs

# 新建文件夹（不传 PARENT_TOKEN 时自动取当前身份「我的空间」根目录兜底）
FOLDER_NAME='新文件夹' node scripts/drive/create_folder.cjs                          # 我的空间根目录
FOLDER_NAME='新文件夹' PARENT_TOKEN='fldcnXXX' node scripts/drive/create_folder.cjs  # 指定父文件夹

# 复制文件 (NAME 可选, 缺省自动生成 "<源标题>（备份 YYYY-MM-DD）"; TYPE 默认按 token 前缀推断 docx/sheet/bitable/file)
# FOLDER_TOKEN 优先级: 环境变量 > config.defaultFolderToken > 不传字段（复制到源文件同级）
FILE_TOKEN='doxrzXXX' node scripts/drive/copy_file.cjs                                        # 默认命名 + 同级/默认目录
FILE_TOKEN='doxrzXXX' FOLDER_TOKEN='fldcnXXX' node scripts/drive/copy_file.cjs                # 默认命名 + 指定目录
FILE_TOKEN='doxrzXXX' NAME='自定义副本名' FOLDER_TOKEN='fldcnXXX' node scripts/drive/copy_file.cjs  # 自定义命名

# 移动文件 (未传 FOLDER_TOKEN 时回落到 config.defaultFolderToken；二者均空报错)
FILE_TOKEN='doxrzXXX' FOLDER_TOKEN='fldcnXXX' node scripts/drive/move_file.cjs

# 删除文件
FILE_TOKEN='doxrzXXX' FILE_TYPE='docx' node scripts/drive/delete_file.cjs

# 创建快捷方式
PARENT_TOKEN='fldcnXXX' TARGET_TOKEN='doxrzXXX' TARGET_TYPE='docx' node scripts/drive/create_shortcut.cjs

# 获取文件元数据（批量）
node scripts/drive/get_file_meta.cjs <<'EOF'
{ "request_docs": [{"doc_token":"xxx","doc_type":"docx"}] }
EOF

# 获取文件统计
FILE_TOKEN='doxrzXXX' node scripts/drive/get_file_statistics.cjs
```

## 上传与下载

```bash
# 上传文件到文件夹
FILE_PATH='./report.pdf' FILE_NAME='report.pdf' PARENT_TOKEN='fldcnXXX' PARENT_TYPE='explorer' node scripts/drive/upload_file.cjs

# 下载文件
FILE_TOKEN='doxrzXXX' OUTPUT_PATH='./output.pdf' node scripts/drive/download_file.cjs

# 上传素材（图片等）
FILE_PATH='./img.png' FILE_NAME='img.png' PARENT_TOKEN='doxrzXXX' PARENT_TYPE='docx_image' node scripts/drive/upload_media.cjs

# 下载素材
FILE_TOKEN='boxcnXXX' OUTPUT_PATH='./img.png' node scripts/drive/download_media.cjs

# 获取临时下载链接
node scripts/drive/get_tmp_download_url.cjs <<'EOF'
{ "file_tokens": ["boxcnXXX", "boxcnYYY"] }
EOF
```

## 导出

```bash
# 创建导出任务
FILE_TOKEN='doxrzXXX' FILE_TYPE='docx' EXPORT_TYPE='pdf' node scripts/drive/create_export_task.cjs

# 查询导出结果
TICKET='xxx' node scripts/drive/get_export_task.cjs
```

## 权限管理

```bash
# 设置链接分享权限
DOC_TOKEN='doxrzXXX' LINK_SHARE='tenant_readable' node scripts/drive/set_public_permission.cjs

# 获取权限设置
DOC_TOKEN='doxrzXXX' node scripts/drive/get_public_permission.cjs

# 添加协作者
DOC_TOKEN='doxrzXXX' MEMBER_ID='user@iflytek.com' PERM='full_access' node scripts/drive/add_member_permission.cjs

# 获取协作者列表
DOC_TOKEN='doxrzXXX' node scripts/drive/list_members.cjs

# 更新协作者权限
DOC_TOKEN='doxrzXXX' MEMBER_ID='xxx' node scripts/drive/update_member.cjs <<'EOF'
{ ... }
EOF

# 移除协作者
DOC_TOKEN='doxrzXXX' MEMBER_ID='xxx' node scripts/drive/delete_member.cjs

# 判断当前用户权限
DOC_TOKEN='doxrzXXX' node scripts/drive/check_member_auth.cjs

# 转移所有者
DOC_TOKEN='doxrzXXX' NEW_OWNER='user@iflytek.com' node scripts/drive/transfer_owner.cjs
```

## 事件订阅

```bash
# 订阅文件事件
FILE_TOKEN='doxrzXXX' node scripts/drive/subscribe_file.cjs

# 查询订阅状态
FILE_TOKEN='doxrzXXX' node scripts/drive/get_subscribe.cjs

# 取消订阅
FILE_TOKEN='doxrzXXX' node scripts/drive/delete_subscribe.cjs
```

## 注意事项

- `FILE_TYPE` 可选值：doc, docx, sheet, bitable, file, folder
- 链接分享禁止 `anyone_editable`（返回 500），用 `tenant_readable` 或 `tenant_editable`
- `PARENT_TYPE` 上传时用 `explorer`（文件夹）或 `docx_image`（文档图片）
- 「我的空间」根目录 token 由 `get_root_folder_meta.cjs` 获取（v2 explorer API）；`create_folder.cjs` 已内置兜底，无需手动获取
- tenant 身份通常没有「我的空间」，根目录类操作请显式 `IFLYTEK_AUTH_MODE='user'`
