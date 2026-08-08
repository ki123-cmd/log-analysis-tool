# i讯飞服务端 API 完整清单

> 数据来源：https://open.xfchat.iflytek.com/document/ukTMukTMukTM/uITNz4iM1MjLyUzM
> 最后更新：2026-03-30

## 图例

- Phase: P1=DocX+Bitable, P2=Drive+权限+Wiki, P3=消息+群组+通讯录, P4=日历+审批+任务, P5=其他
- 状态: ✅=已完成脚本, 🔲=未实现
- SDK: Node SDK 方法链 (client.xxx.xxx.method)

---

## Phase 1: DocX 文档

### 文档操作 (4 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 1 | 创建文档 | POST | /open-apis/docx/v1/documents | client.docx.document.create | ✅ |
| 2 | 获取文档基本信息 | GET | /open-apis/docx/v1/documents/:document_id | client.docx.document.get | ✅ |
| 3 | 获取文档纯文本内容 | GET | /open-apis/docx/v1/documents/:document_id/raw_content | client.docx.document.rawContent | ✅ |
| 4 | 获取文档所有块 | GET | /open-apis/docx/v1/documents/:document_id/blocks | client.docx.documentBlock.list | ✅ |

### 块操作 (6 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 5 | 创建块 | POST | /open-apis/docx/v1/documents/:document_id/blocks/:block_id/children | client.docx.documentBlockChildren.create | ✅ |
| 6 | 更新块的内容 | PATCH | /open-apis/docx/v1/documents/:document_id/blocks/:block_id | client.docx.documentBlock.patch | ✅ |
| 7 | 获取块的内容 | GET | /open-apis/docx/v1/documents/:document_id/blocks/:block_id | client.docx.documentBlock.get | ✅ |
| 8 | 批量更新块的内容 | PATCH | /open-apis/docx/v1/documents/:document_id/blocks/batch_update | client.docx.documentBlock.batchUpdate | ✅ |
| 9 | 获取所有子块 | GET | /open-apis/docx/v1/documents/:document_id/blocks/:block_id/children | client.docx.documentBlockChildren.get | ✅ |
| 10 | 删除块 | DELETE | /open-apis/docx/v1/documents/:document_id/blocks/:block_id/children/batch_delete | client.docx.documentBlockChildren.batchDelete | ✅ |

**DocX 小计: 10 API, 已完成脚本 10 / 10**

---

## Phase 1: Bitable 多维表格

### 多维表格应用 (4 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 1 | 创建多维表格 | POST | /open-apis/bitable/v1/apps | client.bitable.v1.app.create | ✅ |
| 2 | 获取多维表格元数据 | GET | /open-apis/bitable/v1/apps/:app_token | client.bitable.v1.app.get | ✅ |
| 3 | 更新多维表格元数据 | PUT | /open-apis/bitable/v1/apps/:app_token | client.bitable.v1.app.update | ✅ |
| 4 | 复制多维表格 | POST | /open-apis/bitable/v1/apps/:app_token/copy | client.bitable.v1.app.copy | ✅ |

### 数据表 (5 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 5 | 新增一个数据表 | POST | /open-apis/bitable/v1/apps/:app_token/tables | client.bitable.v1.appTable.create | ✅ |
| 6 | 列出数据表 | GET | /open-apis/bitable/v1/apps/:app_token/tables | client.bitable.v1.appTable.list | ✅ |
| 7 | 删除一个数据表 | DELETE | /open-apis/bitable/v1/apps/:app_token/tables/:table_id | client.bitable.v1.appTable.delete | ✅ |
| 8 | 新增多个数据表 | POST | /open-apis/bitable/v1/apps/:app_token/tables/batch_create | client.bitable.v1.appTable.batchCreate | ✅ |
| 9 | 删除多个数据表 | POST | /open-apis/bitable/v1/apps/:app_token/tables/batch_delete | client.bitable.v1.appTable.batchDelete | ✅ |

### 字段 (4 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 10 | 新增字段 | POST | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/fields | client.bitable.v1.appTableField.create | ✅ |
| 11 | 列出字段 | GET | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/fields | client.bitable.v1.appTableField.list | ✅ |
| 12 | 更新字段 | PUT | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/fields/:field_id | client.bitable.v1.appTableField.update | ✅ |
| 13 | 删除字段 | DELETE | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/fields/:field_id | client.bitable.v1.appTableField.delete | ✅ |

### 记录 (8 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 14 | 新增记录 | POST | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/records | client.bitable.v1.appTableRecord.create | ✅ |
| 15 | 查询记录 | POST | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/records/search | client.bitable.v1.appTableRecord.search | ✅ |
| 16 | 更新记录 | PUT | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/records/:record_id | client.bitable.v1.appTableRecord.update | ✅ |
| 17 | 删除记录 | DELETE | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/records/:record_id | client.bitable.v1.appTableRecord.delete | ✅ |
| 18 | 新增多条记录 | POST | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/records/batch_create | client.bitable.v1.appTableRecord.batchCreate | ✅ |
| 19 | 更新多条记录 | POST | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/records/batch_update | client.bitable.v1.appTableRecord.batchUpdate | ✅ |
| 20 | 批量获取记录 | POST | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/records/batch_get | client.bitable.v1.appTableRecord.batchGet | ✅ |
| 21 | 删除多条记录 | POST | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/records/batch_delete | client.bitable.v1.appTableRecord.batchDelete | ✅ |

### 视图 (5 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 22 | 新增视图 | POST | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/views | client.bitable.v1.appTableView.create | ✅ |
| 23 | 列出视图 | GET | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/views | client.bitable.v1.appTableView.list | ✅ |
| 24 | 查询视图 | GET | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/views/:view_id | client.bitable.v1.appTableView.get | ✅ |
| 25 | 更新视图 | PATCH | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/views/:view_id | client.bitable.v1.appTableView.patch | ✅ |
| 26 | 删除视图 | DELETE | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/views/:view_id | client.bitable.v1.appTableView.delete | ✅ |

### 仪表盘 (2 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 27 | 列出仪表盘 | GET | /open-apis/bitable/v1/apps/:app_token/dashboards | client.bitable.v1.appDashboard.list | ✅ |
| 28 | 复制仪表盘 | POST | /open-apis/bitable/v1/apps/:app_token/dashboards/:block_id/copy | client.bitable.v1.appDashboard.copy | ✅ |

### 表单 (4 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 29 | 获取表单元数据 | GET | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/forms/:form_id | client.bitable.v1.appTableForm.get | ✅ |
| 30 | 更新表单元数据 | PATCH | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/forms/:form_id | client.bitable.v1.appTableForm.patch | ✅ |
| 31 | 列出表单问题 | GET | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/forms/:form_id/fields | client.bitable.v1.appTableFormField.list | ✅ |
| 32 | 更新表单问题 | PATCH | /open-apis/bitable/v1/apps/:app_token/tables/:table_id/forms/:form_id/fields/:field_id | client.bitable.v1.appTableFormField.patch | ✅ |

**Bitable 小计: 32 API, 已完成脚本 32 / 32**

---

## Phase 2: 云空间 Drive

### 文件夹 (5 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 1 | 获取我的空间（根文件夹）元数据 | GET | /open-apis/drive/explorer/v2/root_folder/meta | client.request() | ✅ |
| 2 | 获取文件夹中的文件清单 | GET | /open-apis/drive/v1/files | client.drive.v1.file.list | ✅ |
| 3 | 获取文件夹元数据 | GET | /open-apis/drive/explorer/v2/folder/:folderToken/meta | client.request() | ✅ |
| 4 | 新建文件夹 | POST | /open-apis/drive/v1/files/create_folder | client.drive.v1.file.createFolder | ✅ |
| 5 | 获取文件夹下的清单 | GET | /open-apis/drive/explorer/v2/folder/:folderToken/children | client.drive.folder.children | ⛔ v1 list_files 已替代（更优：分页/排序/过滤齐备），不再实现 |

### 文件操作 (8 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 6 | 获取文件元数据 | POST | /open-apis/drive/v1/metas/batch_query | client.drive.v1.meta.batchQuery | ✅ |
| 7 | 获取文件统计信息 | GET | /open-apis/drive/v1/files/:file_token/statistics | client.drive.v1.fileStatistics.get | ✅ |
| 8 | 复制文件 | POST | /open-apis/drive/v1/files/:file_token/copy | client.drive.v1.file.copy | ✅ |
| 9 | 移动文件或文件夹 | POST | /open-apis/drive/v1/files/:file_token/move | client.drive.v1.file.move | ✅ |
| 10 | 删除文件或文件夹 | DELETE | /open-apis/drive/v1/files/:file_token | client.drive.v1.file.delete | ✅ |
| 11 | 创建文件快捷方式 | POST | /open-apis/drive/v1/files/create_shortcut | client.drive.v1.file.createShortcut | ✅ |
| 12 | 搜索云文档 | POST | /open-apis/suite/docs-api/search/object | client.drive.file.search | 🔲 |
| 13 | 下载文件 | GET | /open-apis/drive/v1/files/:file_token/download | client.drive.v1.file.download | ✅ |

### 上传文件 (4 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 14 | 上传文件 | POST | /open-apis/drive/v1/files/upload_all | client.drive.v1.file.uploadAll | ✅ |
| 15 | 分片上传文件（预上传） | POST | /open-apis/drive/v1/files/upload_prepare | client.drive.v1.file.uploadPrepare | 🔲 |
| 16 | 分片上传文件（上传分片） | POST | /open-apis/drive/v1/files/upload_part | client.drive.v1.file.uploadPart | 🔲 |
| 17 | 分片上传文件（完成上传） | POST | /open-apis/drive/v1/files/upload_finish | client.drive.v1.file.uploadFinish | 🔲 |

### 导出云文档 (3 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 18 | 创建导出任务 | POST | /open-apis/drive/v1/export_tasks | client.drive.v1.exportTask.create | ✅ |
| 19 | 查询导出任务结果 | GET | /open-apis/drive/v1/export_tasks/:ticket | client.drive.v1.exportTask.get | ✅ |
| 20 | 下载导出文件 | GET | /open-apis/drive/v1/export_tasks/file/:file_token/download | client.drive.v1.exportTask.download | 🔲 |

### 素材 (6 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 21 | 上传素材 | POST | /open-apis/drive/v1/medias/upload_all | client.drive.v1.media.uploadAll | ✅ |
| 22 | 分片上传素材（预上传） | POST | /open-apis/drive/v1/medias/upload_prepare | client.drive.v1.media.uploadPrepare | 🔲 |
| 23 | 分片上传素材（上传分片） | POST | /open-apis/drive/v1/medias/upload_part | client.drive.v1.media.uploadPart | 🔲 |
| 24 | 分片上传素材（完成上传） | POST | /open-apis/drive/v1/medias/upload_finish | client.drive.v1.media.uploadFinish | 🔲 |
| 25 | 下载素材 | GET | /open-apis/drive/v1/medias/:file_token/download | client.drive.v1.media.download | ✅ |
| 26 | 获取素材临时下载链接 | POST | /open-apis/drive/v1/medias/batch_get_tmp_download_url | client.drive.v1.media.batchGetTmpDownloadUrl | ✅ |

### 收藏 (3 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 27 | 获取收藏列表 | GET | /open-apis/drive/v1/files/starred | client.drive.v1.file.listStarred | 🔲 |
| 28 | 收藏云文档 | POST | /open-apis/drive/v1/files/:file_token/star | client.drive.v1.file.star | 🔲 |
| 29 | 取消收藏 | DELETE | /open-apis/drive/v1/files/:file_token/star | client.drive.v1.file.unstar | 🔲 |

### 订阅与事件 (10 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 30 | 订阅云文档事件 | POST | /open-apis/drive/v1/files/:file_token/subscribe | client.drive.v1.file.subscribe | ✅ |
| 31 | 查询订阅状态 | GET | /open-apis/drive/v1/files/:file_token/get_subscribe | client.drive.v1.file.getSubscribe | ✅ |
| 32 | 取消订阅 | DELETE | /open-apis/drive/v1/files/:file_token/subscribe | client.drive.v1.file.deleteSubscribe | ✅ |
| 33 | 文件标题变更事件 | EVENT | drive.file.title_updated_v1 | — | 🔲 |
| 34 | 文件已读事件 | EVENT | drive.file.read_v1 | — | 🔲 |
| 35 | 文件编辑事件 | EVENT | drive.file.edit_v1 | — | 🔲 |
| 36 | 新增协作者事件 | EVENT | drive.file.permission_member_added_v1 | — | 🔲 |
| 37 | 移除协作者事件 | EVENT | drive.file.permission_member_removed_v1 | — | 🔲 |
| 38 | 文件彻底删除事件 | EVENT | drive.file.trashed_v1 | — | 🔲 |
| 39 | 文件删除事件 | EVENT | drive.file.deleted_v1 | — | 🔲 |

**Drive 小计: 39 API, 已完成脚本 18 / 39**

---

## Phase 2: 权限 Permissions

### 协作者权限管理 (7 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 1 | 获取协作者列表 | GET | /open-apis/drive/v1/permissions/:token/members | client.drive.v1.permissionMember.list | ✅ |
| 2 | 新增协作者 | POST | /open-apis/drive/v1/permissions/:token/members | client.drive.v1.permissionMember.create | ✅ |
| 3 | 更新协作者权限 | PUT | /open-apis/drive/v1/permissions/:token/members/:member_id | client.drive.v1.permissionMember.update | ✅ |
| 4 | 移除协作者 | DELETE | /open-apis/drive/v1/permissions/:token/members/:member_id | client.drive.v1.permissionMember.delete | ✅ |
| 5 | 判断当前用户是否有权限 | POST | /open-apis/drive/v1/permissions/:token/members/auth | client.drive.v1.permissionMember.auth | ✅ |
| 6 | 获取云文档权限设置 | POST | /open-apis/drive/v1/permissions/:token/public | client.drive.v1.permissionPublic.get | ✅ |
| 7 | 更新云文档权限设置 | PATCH | /open-apis/drive/v1/permissions/:token/public | client.drive.v1.permissionPublic.patch | ✅ |

### 文档所有权 (1 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 8 | 转移所有者 | POST | /open-apis/drive/v1/permissions/:token/members/transfer_owner | client.drive.v1.permissionMember.transferOwner | ✅ |

**Permissions 小计: 8 API, 已完成脚本 8 / 8**

---

## Phase 2: 知识库 Wiki

### 知识空间 (3 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 1 | 获取知识空间列表 | GET | /open-apis/wiki/v2/spaces | client.wiki.v2.space.list | ✅ |
| 2 | 获取知识空间信息 | GET | /open-apis/wiki/v2/spaces/:space_id | client.wiki.v2.space.get | ✅ |
| 3 | 创建知识空间 | POST | /open-apis/wiki/v2/spaces | client.wiki.v2.space.create | ✅ |

### 空间成员 (3 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 4 | 获取知识空间成员列表 | GET | /open-apis/wiki/v2/spaces/:space_id/members | client.wiki.v2.spaceMember.list | ✅ |
| 5 | 添加知识空间成员 | POST | /open-apis/wiki/v2/spaces/:space_id/members | client.wiki.v2.spaceMember.create | ✅ |
| 6 | 删除知识空间成员 | DELETE | /open-apis/wiki/v2/spaces/:space_id/members/:member_id | client.wiki.v2.spaceMember.delete | ✅ |

### 空间设置 (1 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 7 | 更新知识空间设置 | PUT | /open-apis/wiki/v2/spaces/:space_id/setting | client.wiki.v2.spaceSetting.update | ✅ |

### 节点 (5 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 8 | 创建知识空间节点 | POST | /open-apis/wiki/v2/spaces/:space_id/nodes | client.wiki.v2.spaceNode.create | ✅ |
| 9 | 获取知识空间节点信息 | GET | /open-apis/wiki/v2/spaces/get_node | client.wiki.v2.space.getNode | ✅ |
| 10 | 获取子节点列表 | GET | /open-apis/wiki/v2/spaces/:space_id/nodes | client.wiki.v2.spaceNode.list | ✅ |
| 11 | 移动知识空间节点 | POST | /open-apis/wiki/v2/spaces/:space_id/nodes/:node_token/move | client.wiki.v2.spaceNode.move | ✅ |
| 12 | 搜索 Wiki 节点 | POST | /open-apis/wiki/v1/nodes/search | client.wiki.v1.node.search | ✅ |

### 任务 (1 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 13 | 获取任务结果 | GET | /open-apis/wiki/v2/tasks/:task_id | client.wiki.v2.task.get | ✅ |

**Wiki 小计: 13 API, 已完成脚本 13 / 13**

---

## Phase 3: 消息 Messages

### 消息发送与管理 (10 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 1 | 发送消息 | POST | /open-apis/im/v1/messages | client.im.v1.message.create | ✅ |
| 2 | 回复消息 | POST | /open-apis/im/v1/messages/:message_id/reply | client.im.v1.message.reply | ✅ |
| 3 | 编辑消息 | PUT | /open-apis/im/v1/messages/:message_id | client.im.v1.message.update | ✅ |
| 4 | 撤回消息 | DELETE | /open-apis/im/v1/messages/:message_id | client.im.v1.message.delete | ✅ |
| 5 | 转发消息 | POST | /open-apis/im/v1/messages/:message_id/forward | client.im.v1.message.forward | ✅ |
| 6 | 合并转发消息 | POST | /open-apis/im/v1/messages/merge_forward | client.im.v1.message.mergeForward | ✅ |
| 7 | 获取会话历史消息 | GET | /open-apis/im/v1/messages | client.im.v1.message.list | ✅ |
| 8 | 获取指定消息的内容 | GET | /open-apis/im/v1/messages/:message_id | client.im.v1.message.get | ✅ |
| 9 | 获取消息已读信息 | GET | /open-apis/im/v1/messages/:message_id/read_users | client.im.v1.messageReadUser.list | ✅ |
| 10 | 发送应用内加急 | PATCH | /open-apis/im/v1/messages/:message_id/urgent_app | client.im.v1.message.urgentApp | ✅ |

### 消息卡片交互 (2 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 11 | 延时更新消息卡片 | PATCH | /open-apis/im/v1/messages/:message_id/patch | client.im.v1.message.patch | ✅ |
| 12 | 发送仅特定人可见的消息卡片 | POST | /open-apis/ephemeral/v1/send | client.ephemeral.v1.send | 🔲 |

### 表情回复 (3 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 13 | 添加消息表情回复 | POST | /open-apis/im/v1/messages/:message_id/reactions | client.im.v1.messageReaction.create | ✅ |
| 14 | 删除消息表情回复 | DELETE | /open-apis/im/v1/messages/:message_id/reactions/:reaction_id | client.im.v1.messageReaction.delete | ✅ |
| 15 | 获取消息表情回复 | GET | /open-apis/im/v1/messages/:message_id/reactions | client.im.v1.messageReaction.list | ✅ |

### Pin 消息 (3 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 16 | Pin 消息 | POST | /open-apis/im/v1/pins | client.im.v1.pin.create | ✅ |
| 17 | 取消 Pin 消息 | DELETE | /open-apis/im/v1/pins/:message_id | client.im.v1.pin.delete | ✅ |
| 18 | 获取 Pin 消息列表 | GET | /open-apis/im/v1/pins | client.im.v1.pin.list | ✅ |

### 文件与图片 (4 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 19 | 上传图片 | POST | /open-apis/im/v1/images | client.im.v1.image.create | ✅ |
| 20 | 下载图片 | GET | /open-apis/im/v1/images/:image_key | client.im.v1.image.get | ✅ |
| 21 | 上传文件 | POST | /open-apis/im/v1/files | client.im.v1.file.create | ✅ |
| 22 | 下载文件 | GET | /open-apis/im/v1/files/:file_key | client.im.v1.file.get | ✅ |

**Messages 小计: 22 API, 已完成脚本 21 / 22**

---

## Phase 3: 群组 Groups

### 群基础管理 (6 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 1 | 创建群 | POST | /open-apis/im/v1/chats | client.im.v1.chat.create | ✅ |
| 2 | 获取群信息 | GET | /open-apis/im/v1/chats/:chat_id | client.im.v1.chat.get | ✅ |
| 3 | 更新群信息 | PUT | /open-apis/im/v1/chats/:chat_id | client.im.v1.chat.update | ✅ |
| 4 | 解散群 | DELETE | /open-apis/im/v1/chats/:chat_id | client.im.v1.chat.delete | ✅ |
| 5 | 获取用户或机器人所在的群列表 | GET | /open-apis/im/v1/chats | client.im.v1.chat.list | ✅ |
| 6 | 搜索对用户或机器人可见的群列表 | GET | /open-apis/im/v1/chats/search | client.im.v1.chat.search | ✅ |

### 群成员 (6 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 7 | 获取群成员列表 | GET | /open-apis/im/v1/chats/:chat_id/members | client.im.v1.chatMembers.get | ✅ |
| 8 | 将用户或机器人加入群 | POST | /open-apis/im/v1/chats/:chat_id/members | client.im.v1.chatMembers.create | ✅ |
| 9 | 将用户或机器人移出群 | DELETE | /open-apis/im/v1/chats/:chat_id/members | client.im.v1.chatMembers.delete | ✅ |
| 10 | 判断用户或机器人是否在群里 | GET | /open-apis/im/v1/chats/:chat_id/members/is_in_chat | client.im.v1.chatMembers.isInChat | ✅ |
| 11 | 指定群管理员 | POST | /open-apis/im/v1/chats/:chat_id/managers/add_managers | client.im.v1.chatManagers.addManagers | 🔲 |
| 12 | 删除群管理员 | POST | /open-apis/im/v1/chats/:chat_id/managers/delete_managers | client.im.v1.chatManagers.deleteManagers | 🔲 |

### 群公告 (2 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 13 | 获取群公告信息 | GET | /open-apis/im/v1/chats/:chat_id/announcement | client.im.v1.chatAnnouncement.get | ✅ |
| 14 | 更新群公告信息 | PATCH | /open-apis/im/v1/chats/:chat_id/announcement | client.im.v1.chatAnnouncement.patch | ✅ |

### 群菜单 (4 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 15 | 获取群菜单 | GET | /open-apis/im/v1/chats/:chat_id/menu_tree | client.im.v1.chatMenuTree.get | 🔲 |
| 16 | 创建群菜单 | POST | /open-apis/im/v1/chats/:chat_id/menu_tree | client.im.v1.chatMenuTree.create | 🔲 |
| 17 | 修改群菜单 | PATCH | /open-apis/im/v1/chats/:chat_id/menu_tree/:menu_id | client.im.v1.chatMenuItem.patch | 🔲 |
| 18 | 删除群菜单 | DELETE | /open-apis/im/v1/chats/:chat_id/menu_tree/:menu_id | client.im.v1.chatMenuItem.delete | 🔲 |

### 群标签 (2 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 19 | 获取群标签 | GET | /open-apis/im/v1/chats/:chat_id/chat_tab/list_tabs | client.im.v1.chatTab.listTabs | 🔲 |
| 20 | 更新群标签 | POST | /open-apis/im/v1/chats/:chat_id/chat_tab/update_tabs | client.im.v1.chatTab.updateTabs | 🔲 |

**Groups 小计: 20 API, 已完成脚本 12 / 20**

---

## Phase 3: 通讯录 Contacts

### 用户管理 (8 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 1 | 创建用户 | POST | /open-apis/contact/v3/users | client.contact.v3.user.create | ✅ |
| 2 | 获取单个用户信息 | GET | /open-apis/contact/v3/users/:user_id | client.contact.v3.user.get | ✅ |
| 3 | 修改用户部分信息 | PATCH | /open-apis/contact/v3/users/:user_id | client.contact.v3.user.patch | ✅ |
| 4 | 更新用户所有信息 | PUT | /open-apis/contact/v3/users/:user_id | client.contact.v3.user.update | ✅ |
| 5 | 删除用户 | DELETE | /open-apis/contact/v3/users/:user_id | client.contact.v3.user.delete | ✅ |
| 6 | 获取用户列表 | GET | /open-apis/contact/v3/users | client.contact.v3.user.list | ✅ |
| 7 | 通过手机号或邮箱获取用户 ID | POST | /open-apis/contact/v3/users/batch_get_id | client.contact.v3.user.batchGetId | ✅ |
| 8 | 批量获取用户信息 | GET | /open-apis/contact/v3/users/batch | client.contact.v3.user.batch | ✅ |

### 部门管理 (8 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 9 | 创建部门 | POST | /open-apis/contact/v3/departments | client.contact.v3.department.create | ✅ |
| 10 | 获取单个部门信息 | GET | /open-apis/contact/v3/departments/:department_id | client.contact.v3.department.get | ✅ |
| 11 | 修改部门部分信息 | PATCH | /open-apis/contact/v3/departments/:department_id | client.contact.v3.department.patch | ✅ |
| 12 | 更新部门所有信息 | PUT | /open-apis/contact/v3/departments/:department_id | client.contact.v3.department.update | ✅ |
| 13 | 删除部门 | DELETE | /open-apis/contact/v3/departments/:department_id | client.contact.v3.department.delete | ✅ |
| 14 | 获取子部门列表 | GET | /open-apis/contact/v3/departments/:department_id/children | client.contact.v3.department.children | ✅ |
| 15 | 获取部门直属用户列表 | GET | /open-apis/contact/v3/users/find_by_department | client.contact.v3.user.findByDepartment | ✅ |
| 16 | 搜索部门 | POST | /open-apis/contact/v3/departments/search | client.contact.v3.department.search | ✅ |

### 用户组 (6 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 17 | 创建用户组 | POST | /open-apis/contact/v3/group | client.contact.v3.group.create | ✅ |
| 18 | 获取用户组 | GET | /open-apis/contact/v3/group/:group_id | client.contact.v3.group.get | ✅ |
| 19 | 更新用户组 | PATCH | /open-apis/contact/v3/group/:group_id | client.contact.v3.group.patch | ✅ |
| 20 | 删除用户组 | DELETE | /open-apis/contact/v3/group/:group_id | client.contact.v3.group.delete | ✅ |
| 21 | 获取用户组列表 | GET | /open-apis/contact/v3/group/simplelist | client.contact.v3.group.simplelist | ✅ |
| 22 | 获取用户组成员列表 | GET | /open-apis/contact/v3/group/:group_id/member/simplelist | client.contact.v3.groupMember.simplelist | ✅ |

### 单位管理 (5 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 23 | 创建单位 | POST | /open-apis/contact/v3/unit | client.contact.v3.unit.create | ✅ |
| 24 | 获取单位信息 | GET | /open-apis/contact/v3/unit/:unit_id | client.contact.v3.unit.get | ✅ |
| 25 | 修改单位 | PATCH | /open-apis/contact/v3/unit/:unit_id | client.contact.v3.unit.patch | ✅ |
| 26 | 删除单位 | DELETE | /open-apis/contact/v3/unit/:unit_id | client.contact.v3.unit.delete | ✅ |
| 27 | 获取单位列表 | GET | /open-apis/contact/v3/unit | client.contact.v3.unit.list | ✅ |

### 搜索 (2 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 28 | 搜索用户 | GET | /open-apis/search/v1/user | client.search.v1.user.create | ✅ |
| 29 | 搜索部门 | GET | /open-apis/search/v1/department | client.search.v1.department.create | ✅ |

### 自定义属性 (2 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 30 | 获取企业自定义用户属性配置 | GET | /open-apis/contact/v3/custom_attrs | client.contact.v3.customAttr.list | ✅ |
| 31 | 批量获取用户自定义属性 | GET | /open-apis/contact/v3/custom_attrs/batch | — | ✅ |

**Contacts 小计: 31 API, 已完成脚本 31 / 31**

---

## Phase 4: 日历 Calendar

### 日历管理 (7 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 1 | 创建日历 | POST | /open-apis/calendar/v4/calendars | client.calendar.v4.calendar.create | ✅ |
| 2 | 获取日历 | GET | /open-apis/calendar/v4/calendars/:calendar_id | client.calendar.v4.calendar.get | ✅ |
| 3 | 获取日历列表 | GET | /open-apis/calendar/v4/calendars | client.calendar.v4.calendar.list | ✅ |
| 4 | 更新日历 | PATCH | /open-apis/calendar/v4/calendars/:calendar_id | client.calendar.v4.calendar.patch | ✅ |
| 5 | 删除日历 | DELETE | /open-apis/calendar/v4/calendars/:calendar_id | client.calendar.v4.calendar.delete | ✅ |
| 6 | 搜索日历 | POST | /open-apis/calendar/v4/calendars/search | client.calendar.v4.calendar.search | ✅ |
| 7 | 订阅日历 | POST | /open-apis/calendar/v4/calendars/:calendar_id/subscribe | client.calendar.v4.calendar.subscribe | ✅ |

### 日历访问控制 (3 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 8 | 创建访问控制 | POST | /open-apis/calendar/v4/calendars/:calendar_id/acls | client.calendar.v4.calendarAcl.create | ✅ |
| 9 | 获取访问控制列表 | GET | /open-apis/calendar/v4/calendars/:calendar_id/acls | client.calendar.v4.calendarAcl.list | ✅ |
| 10 | 删除访问控制 | DELETE | /open-apis/calendar/v4/calendars/:calendar_id/acls/:acl_id | client.calendar.v4.calendarAcl.delete | ✅ |

### 日程管理 (9 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 11 | 创建日程 | POST | /open-apis/calendar/v4/calendars/:calendar_id/events | client.calendar.v4.calendarEvent.create | ✅ |
| 12 | 获取日程 | GET | /open-apis/calendar/v4/calendars/:calendar_id/events/:event_id | client.calendar.v4.calendarEvent.get | ✅ |
| 13 | 获取日程列表 | GET | /open-apis/calendar/v4/calendars/:calendar_id/events | client.calendar.v4.calendarEvent.list | ✅ |
| 14 | 更新日程 | PATCH | /open-apis/calendar/v4/calendars/:calendar_id/events/:event_id | client.calendar.v4.calendarEvent.patch | ✅ |
| 15 | 删除日程 | DELETE | /open-apis/calendar/v4/calendars/:calendar_id/events/:event_id | client.calendar.v4.calendarEvent.delete | ✅ |
| 16 | 搜索日程 | POST | /open-apis/calendar/v4/calendars/:calendar_id/events/search | client.calendar.v4.calendarEvent.search | ✅ |
| 17 | 订阅日程变更事件 | POST | /open-apis/calendar/v4/calendars/:calendar_id/events/subscription | client.calendar.v4.calendarEvent.subscription | ✅ |
| 18 | 获取重复日程实例 | GET | /open-apis/calendar/v4/calendars/:calendar_id/events/:event_id/instances | client.calendar.v4.calendarEventInstance.list | ✅ |
| 19 | 回复日程 | POST | /open-apis/calendar/v4/calendars/:calendar_id/events/:event_id/reply | client.calendar.v4.calendarEvent.reply | ✅ |

### 日程参与人 (4 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 20 | 添加日程参与人 | POST | /open-apis/calendar/v4/calendars/:calendar_id/events/:event_id/attendees | client.calendar.v4.calendarEventAttendee.create | ✅ |
| 21 | 获取日程参与人列表 | GET | /open-apis/calendar/v4/calendars/:calendar_id/events/:event_id/attendees | client.calendar.v4.calendarEventAttendee.list | ✅ |
| 22 | 删除日程参与人 | POST | /open-apis/calendar/v4/calendars/:calendar_id/events/:event_id/attendees/batch_delete | client.calendar.v4.calendarEventAttendee.batchDelete | ✅ |
| 23 | 获取参与人群成员列表 | GET | /open-apis/calendar/v4/calendars/:calendar_id/events/:event_id/attendees/:attendee_id/chat_members | client.calendar.v4.calendarEventAttendeeChatMember.list | ✅ |

### 会议室日程 (3 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 24 | 查询会议室忙闲 | POST | /open-apis/calendar/v4/freebusy/list | client.calendar.v4.freebusy.list | 🔲 |
| 25 | 获取会议室列表 | GET | /open-apis/calendar/v4/calendars/:calendar_id/events/:event_id/meeting_rooms | — | 🔲 |
| 26 | 查询主日历信息 | GET | /open-apis/calendar/v4/calendars/primary | client.calendar.v4.calendar.primary | 🔲 |

### 请假日程 (1 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 27 | 创建请假日程 | POST | /open-apis/calendar/v4/timeoff_events | client.calendar.v4.timeoffEvent.create | 🔲 |

### 日历同步 (3 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 28 | 生成 CalDAV 配置 | POST | /open-apis/calendar/v4/settings/generate_caldav_conf | client.calendar.v4.setting.generateCaldavConf | 🔲 |
| 29 | 创建 Exchange 绑定 | POST | /open-apis/calendar/v4/exchange_bindings | client.calendar.v4.exchangeBinding.create | 🔲 |
| 30 | 删除 Exchange 绑定 | DELETE | /open-apis/calendar/v4/exchange_bindings/:exchange_binding_id | client.calendar.v4.exchangeBinding.delete | 🔲 |

**Calendar 小计: 30 API, 已完成脚本 23 / 30**

---

## Phase 4: 审批 Approval

### 审批定义 (4 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 1 | 查看审批定义 | GET | /open-apis/approval/v4/approvals/:approval_code | client.approval.v4.approval.get | ✅ |
| 2 | 创建审批定义 | POST | /open-apis/approval/v4/approvals | client.approval.v4.approval.create | ✅ |
| 3 | 订阅审批事件 | POST | /open-apis/approval/v4/approvals/:approval_code/subscribe | client.approval.v4.approval.subscribe | ✅ |
| 4 | 取消订阅审批事件 | POST | /open-apis/approval/v4/approvals/:approval_code/unsubscribe | client.approval.v4.approval.unsubscribe | ✅ |

### 审批实例 (8 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 5 | 创建审批实例 | POST | /open-apis/approval/v4/instances | client.approval.v4.instance.create | ✅ |
| 6 | 获取单个审批实例详情 | GET | /open-apis/approval/v4/instances/:instance_id | client.approval.v4.instance.get | ✅ |
| 7 | 获取审批实例列表 | GET | /open-apis/approval/v4/instances | client.approval.v4.instance.list | ✅ |
| 8 | 撤回审批实例 | POST | /open-apis/approval/v4/instances/cancel | client.approval.v4.instance.cancel | ✅ |
| 9 | 抄送审批实例 | POST | /open-apis/approval/v4/instances/cc | client.approval.v4.instance.cc | ✅ |
| 10 | 审批实例预览 | POST | /open-apis/approval/v4/instances/preview | client.approval.v4.instance.preview | ✅ |
| 11 | 查询实例列表 | POST | /open-apis/approval/v4/instances/query | client.approval.v4.instance.query | ✅ |
| 12 | 搜索审批实例 | POST | /open-apis/approval/v4/instances/search | client.approval.v4.instance.search | ✅ |

### 审批任务 (7 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 13 | 同意审批任务 | POST | /open-apis/approval/v4/tasks/approve | client.approval.v4.task.approve | ✅ |
| 14 | 拒绝审批任务 | POST | /open-apis/approval/v4/tasks/reject | client.approval.v4.task.reject | ✅ |
| 15 | 转交审批任务 | POST | /open-apis/approval/v4/tasks/transfer | client.approval.v4.task.transfer | ✅ |
| 16 | 退回审批任务 | POST | /open-apis/approval/v4/tasks/specified_rollback | client.approval.v4.task.specifiedRollback | ✅ |
| 17 | 加签审批任务 | POST | /open-apis/approval/v4/instances/add_sign | client.approval.v4.instance.addSign | ✅ |
| 18 | 重新提交审批任务 | POST | /open-apis/approval/v4/tasks/resubmit | client.approval.v4.task.resubmit | ✅ |
| 19 | 获取审批任务列表 | GET | /open-apis/approval/v4/tasks/query | client.approval.v4.task.query | ✅ |

### 审批评论 (4 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 20 | 创建评论 | POST | /open-apis/approval/v4/instances/:instance_id/comments | client.approval.v4.instanceComment.create | ✅ |
| 21 | 获取评论 | GET | /open-apis/approval/v4/instances/:instance_id/comments | client.approval.v4.instanceComment.list | ✅ |
| 22 | 删除评论 | DELETE | /open-apis/approval/v4/instances/:instance_id/comments/:comment_id | client.approval.v4.instanceComment.delete | ✅ |
| 23 | 清空评论 | POST | /open-apis/approval/v4/instances/:instance_id/comments/remove | client.approval.v4.instanceComment.remove | ✅ |

### 三方审批 (3 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 24 | 创建三方审批定义 | POST | /open-apis/approval/v4/external_approvals | client.approval.v4.externalApproval.create | ✅ |
| 25 | 同步三方审批实例 | POST | /open-apis/approval/v4/external_instances | client.approval.v4.externalInstance.create | ✅ |
| 26 | 校验三方审批外部 ID | POST | /open-apis/approval/v4/external_instances/check | client.approval.v4.externalInstance.check | ✅ |

### 审批 Bot (2 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 27 | 发送审批 Bot 消息 | POST | /open-apis/approval/v4/instances/:instance_id/bot/send | — | ✅ |
| 28 | 上传审批文件 | POST | /open-apis/approval/v4/files/upload | client.approval.v4.file.upload | ✅ |

**Approval 小计: 28 API, 已完成脚本 28 / 28**

---

## Phase 4: 任务 Tasks

### 任务管理 (6 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 1 | 创建任务 | POST | /open-apis/task/v2/tasks | client.task.v2.task.create | ✅ |
| 2 | 获取任务详情 | GET | /open-apis/task/v2/tasks/:task_guid | client.task.v2.task.get | ✅ |
| 3 | 更新任务 | PATCH | /open-apis/task/v2/tasks/:task_guid | client.task.v2.task.patch | ✅ |
| 4 | 删除任务 | DELETE | /open-apis/task/v2/tasks/:task_guid | client.task.v2.task.delete | ✅ |
| 5 | 列取任务列表 | GET | /open-apis/task/v2/tasks | client.task.v2.task.list | ✅ |
| 6 | 添加任务成员 | POST | /open-apis/task/v2/tasks/:task_guid/add_members | client.task.v2.task.addMembers | ✅ |

### 子任务 (4 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 7 | 创建子任务 | POST | /open-apis/task/v2/tasks/:task_guid/subtasks | client.task.v2.taskSubtask.create | ✅ |
| 8 | 获取子任务列表 | GET | /open-apis/task/v2/tasks/:task_guid/subtasks | client.task.v2.taskSubtask.list | ✅ |
| 9 | 更新子任务 | PATCH | /open-apis/task/v2/tasks/:task_guid/subtasks/:subtask_guid | client.task.v2.taskSubtask.patch | ✅ |
| 10 | 删除子任务 | DELETE | /open-apis/task/v2/tasks/:task_guid/subtasks/:subtask_guid | client.task.v2.taskSubtask.delete | ✅ |

### 清单 (5 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 11 | 创建清单 | POST | /open-apis/task/v2/tasklists | client.task.v2.tasklist.create | ✅ |
| 12 | 获取清单详情 | GET | /open-apis/task/v2/tasklists/:tasklist_guid | client.task.v2.tasklist.get | ✅ |
| 13 | 更新清单 | PATCH | /open-apis/task/v2/tasklists/:tasklist_guid | client.task.v2.tasklist.patch | ✅ |
| 14 | 删除清单 | DELETE | /open-apis/task/v2/tasklists/:tasklist_guid | client.task.v2.tasklist.delete | ✅ |
| 15 | 列取清单列表 | GET | /open-apis/task/v2/tasklists | client.task.v2.tasklist.list | ✅ |

### 评论 (4 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 16 | 创建评论 | POST | /open-apis/task/v2/comments | client.task.v2.comment.create | ✅ |
| 17 | 获取评论详情 | GET | /open-apis/task/v2/comments/:comment_id | client.task.v2.comment.get | ✅ |
| 18 | 更新评论 | PUT | /open-apis/task/v2/comments/:comment_id | client.task.v2.comment.update | ✅ |
| 19 | 删除评论 | DELETE | /open-apis/task/v2/comments/:comment_id | client.task.v2.comment.delete | ✅ |

### 附件 (3 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 20 | 上传附件 | POST | /open-apis/task/v2/attachments/upload | client.task.v2.attachment.upload | ✅ |
| 21 | 获取附件列表 | GET | /open-apis/task/v2/attachments | client.task.v2.attachment.list | ✅ |
| 22 | 删除附件 | DELETE | /open-apis/task/v2/attachments/:attachment_guid | client.task.v2.attachment.delete | ✅ |

### 自定义字段与分组 (3 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 23 | 创建自定义字段 | POST | /open-apis/task/v2/custom_fields | client.task.v2.customField.create | ✅ |
| 24 | 获取自定义字段 | GET | /open-apis/task/v2/custom_fields/:custom_field_guid | client.task.v2.customField.get | ✅ |
| 25 | 创建自定义分组 | POST | /open-apis/task/v2/sections | client.task.v2.section.create | ✅ |

**Tasks 小计: 25 API, 已完成脚本 25 / 25**

---

## Phase 5: 电子表格 Sheets

### 表格操作 (4 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 1 | 创建表格 | POST | /open-apis/sheets/v3/spreadsheets | client.sheets.v3.spreadsheet.create | ✅ |
| 2 | 获取表格元数据 | GET | /open-apis/sheets/v3/spreadsheets/:spreadsheet_token | client.sheets.v3.spreadsheet.get | ✅ |
| 3 | 获取工作表 | GET | /open-apis/sheets/v3/spreadsheets/:spreadsheet_token/sheets/:sheet_id | client.sheets.v3.spreadsheetSheet.get | ✅ |
| 4 | 查询工作表列表 | GET | /open-apis/sheets/v3/spreadsheets/:spreadsheet_token/sheets/query | client.sheets.v3.spreadsheetSheet.query | ✅ |

### 数据操作 (6 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 5 | 读取单个范围 | GET | /open-apis/sheets/v2/spreadsheets/:spreadsheet_token/values/:range | client.request() | ✅ |
| 6 | 向单个范围写入数据 | PUT | /open-apis/sheets/v2/spreadsheets/:spreadsheet_token/values | client.request() | ✅ |
| 7 | 向多个范围写入数据 | POST | /open-apis/sheets/v2/spreadsheets/:spreadsheet_token/values_batch_update | client.request() | ✅ |
| 8 | 向范围追加数据 | POST | /open-apis/sheets/v2/spreadsheets/:spreadsheet_token/values_append | client.request() | ✅ |
| 9 | 插入数据 | POST | /open-apis/sheets/v2/spreadsheets/:spreadsheet_token/insert_dimension_range | — | 🔲 |
| 10 | 增加行列 | POST | /open-apis/sheets/v2/spreadsheets/:spreadsheet_token/dimension_range | — | 🔲 |

### 筛选与样式 (5 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 11 | 创建筛选 | POST | /open-apis/sheets/v3/spreadsheets/:spreadsheet_token/sheets/:sheet_id/filter | client.sheets.v3.spreadsheetSheetFilter.create | ✅ |
| 12 | 获取筛选 | GET | /open-apis/sheets/v3/spreadsheets/:spreadsheet_token/sheets/:sheet_id/filter | client.sheets.v3.spreadsheetSheetFilter.get | ✅ |
| 13 | 更新筛选 | PUT | /open-apis/sheets/v3/spreadsheets/:spreadsheet_token/sheets/:sheet_id/filter | client.sheets.v3.spreadsheetSheetFilter.update | ✅ |
| 14 | 删除筛选 | DELETE | /open-apis/sheets/v3/spreadsheets/:spreadsheet_token/sheets/:sheet_id/filter | client.sheets.v3.spreadsheetSheetFilter.delete | ✅ |
| 15 | 设置单元格样式 | PUT | /open-apis/sheets/v2/spreadsheets/:spreadsheet_token/style | client.request() | ✅ |

**Sheets 小计: 15 API, 已完成脚本 13 / 15**

---

## Phase 5: 文档评论 Comments

### 评论管理 (8 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 1 | 添加全文评论 | POST | /open-apis/drive/v1/files/:file_token/comments | client.drive.v1.fileComment.create | ✅ |
| 2 | 获取评论 | GET | /open-apis/drive/v1/files/:file_token/comments/:comment_id | client.drive.v1.fileComment.get | ✅ |
| 3 | 获取评论列表 | GET | /open-apis/drive/v1/files/:file_token/comments | client.drive.v1.fileComment.list | ✅ |
| 4 | 解决/恢复评论 | PATCH | /open-apis/drive/v1/files/:file_token/comments/:comment_id | client.drive.v1.fileComment.patch | ✅ |
| 5 | 添加回复 | POST | /open-apis/drive/v1/files/:file_token/comments/:comment_id/replies | client.drive.v1.fileCommentReply.create | 🔲 |
| 6 | 获取回复列表 | GET | /open-apis/drive/v1/files/:file_token/comments/:comment_id/replies | client.drive.v1.fileCommentReply.list | ✅ |
| 7 | 更新回复 | PUT | /open-apis/drive/v1/files/:file_token/comments/:comment_id/replies/:reply_id | client.drive.v1.fileCommentReply.update | ✅ |
| 8 | 删除回复 | DELETE | /open-apis/drive/v1/files/:file_token/comments/:comment_id/replies/:reply_id | client.drive.v1.fileCommentReply.delete | ✅ |

**Comments 小计: 8 API, 已完成脚本 7 / 8**

---

## Phase 5: 画板 Whiteboard

### 画板管理 (5 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 1 | 获取画板元数据 | GET | /open-apis/board/v1/whiteboards/:whiteboard_id | client.board.v1.whiteboard.get | 🔲 |
| 2 | 获取所有节点 | GET | /open-apis/board/v1/whiteboards/:whiteboard_id/nodes | client.board.v1.whiteboardNode.list | ✅ |
| 3 | 新增节点 | POST | /open-apis/board/v1/whiteboards/:whiteboard_id/nodes | client.board.v1.whiteboardNode.create | ✅ |
| 4 | 下载画板为图片 | GET | /open-apis/board/v1/whiteboards/:whiteboard_id/download_as_image | client.board.v1.whiteboard.downloadAsImage | ✅ |
| 5 | 获取分享设置 | GET | /open-apis/board/v1/whiteboards/:whiteboard_id/sharing | client.board.v1.whiteboardSharing.get | 🔲 |

**Whiteboard 小计: 5 API, 已完成脚本 3 / 5**

---

## Phase 5: 消息卡片 Interactive Cards

### 卡片模板 (3 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 1 | 创建卡片实例 | POST | /open-apis/cardkit/v1/cards | client.cardkit.v1.card.create | ✅ |
| 2 | 获取卡片实例 | GET | /open-apis/cardkit/v1/cards/:card_id | client.cardkit.v1.card.get | 🔲 |
| 3 | 更新卡片内容 | PUT | /open-apis/cardkit/v1/cards/:card_id | client.cardkit.v1.card.update | ✅ |

### 卡片组件 (2 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 4 | 获取卡片组件内容 | GET | /open-apis/cardkit/v1/cards/:card_id/elements/:element_id | client.cardkit.v1.cardElement.get | 🔲 |
| 5 | 局部更新卡片组件 | PATCH | /open-apis/cardkit/v1/cards/:card_id/elements/:element_id | client.cardkit.v1.cardElement.patch | ✅ |

**Cards 小计: 5 API, 已完成脚本 3 / 5**

---

## Phase 5: 机器人 Bot

### 机器人管理 (3 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 1 | 获取机器人信息 | GET | /open-apis/bot/v3/info | client.bot.v3.botInfo.get | 🔲 |
| 2 | 添加机器人到群 | POST | /open-apis/im/v1/chats/:chat_id/members (bot) | — | 🔲 |
| 3 | 拉取机器人进群事件 | EVENT | im.chat.member.bot.added_v1 | — | 🔲 |

**Bot 小计: 3 API, 已完成脚本 0 / 3**

---

## Phase 5: AI 能力

### 智能文档处理 (5 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 1 | 识别文件中的语音 | POST | /open-apis/speech_to_text/v1/speech/file_recognize | client.speechToText.v1.speech.fileRecognize | ✅ |
| 2 | 识别语音流 | POST | /open-apis/speech_to_text/v1/speech/stream_recognize | client.speechToText.v1.speech.streamRecognize | 🔲 |
| 3 | 翻译文本 | POST | /open-apis/translation/v1/text/translate | client.translation.v1.text.translate | ✅ |
| 4 | 检测文本语种 | POST | /open-apis/translation/v1/text/detect | client.translation.v1.text.detect | ✅ |
| 5 | 光学字符识别 (OCR) | POST | /open-apis/optical_char_recognition/v1/image/basic_recognize | client.opticalCharRecognition.v1.image.basicRecognize | ✅ |

### AI 大模型 (5 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 6 | 获取 AI 对话 | POST | /open-apis/ai/v1/sessions/chat | — | 🔲 |
| 7 | AI 文档摘要 | POST | /open-apis/ai/v1/document/extract | — | 🔲 |
| 8 | AI 内容总结 | POST | /open-apis/ai/v1/content/summarize | — | 🔲 |
| 9 | AI 写作辅助 | POST | /open-apis/ai/v1/content/generate | — | 🔲 |
| 10 | AI 数据分析 | POST | /open-apis/ai/v1/data/analyze | — | 🔲 |

**AI 小计: 10 API, 已完成脚本 4 / 10**

---

## Phase 5: 其他企业服务

### 邮箱 Mail (8 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 1 | 获取邮箱地址 | GET | /open-apis/mail/v1/mailgroups | client.mail.v1.mailgroup.list | ✅ |
| 2 | 创建邮件组 | POST | /open-apis/mail/v1/mailgroups | client.mail.v1.mailgroup.create | ✅ |
| 3 | 获取邮件组信息 | GET | /open-apis/mail/v1/mailgroups/:mailgroup_id | client.mail.v1.mailgroup.get | ✅ |
| 4 | 修改邮件组 | PATCH | /open-apis/mail/v1/mailgroups/:mailgroup_id | client.mail.v1.mailgroup.patch | ✅ |
| 5 | 删除邮件组 | DELETE | /open-apis/mail/v1/mailgroups/:mailgroup_id | client.mail.v1.mailgroup.delete | 🔲 |
| 6 | 添加邮件组成员 | POST | /open-apis/mail/v1/mailgroups/:mailgroup_id/members | client.mail.v1.mailgroupMember.create | 🔲 |
| 7 | 获取邮件组成员列表 | GET | /open-apis/mail/v1/mailgroups/:mailgroup_id/members | client.mail.v1.mailgroupMember.list | 🔲 |
| 8 | 删除邮件组成员 | DELETE | /open-apis/mail/v1/mailgroups/:mailgroup_id/members/:member_id | client.mail.v1.mailgroupMember.delete | 🔲 |

### 服务台 Helpdesk (6 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 9 | 创建工单 | POST | /open-apis/helpdesk/v1/tickets | client.helpdesk.v1.ticket.create | 🔲 |
| 10 | 获取工单详情 | GET | /open-apis/helpdesk/v1/tickets/:ticket_id | client.helpdesk.v1.ticket.get | 🔲 |
| 11 | 更新工单 | PUT | /open-apis/helpdesk/v1/tickets/:ticket_id | client.helpdesk.v1.ticket.update | 🔲 |
| 12 | 获取工单列表 | GET | /open-apis/helpdesk/v1/tickets | client.helpdesk.v1.ticket.list | 🔲 |
| 13 | 获取 FAQ 列表 | GET | /open-apis/helpdesk/v1/faqs | client.helpdesk.v1.faq.list | 🔲 |
| 14 | 搜索 FAQ | GET | /open-apis/helpdesk/v1/faqs/search | client.helpdesk.v1.faq.search | 🔲 |

### 考勤 Attendance (6 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 15 | 获取打卡结果 | POST | /open-apis/attendance/v1/user_tasks/query | client.attendance.v1.userTask.query | 🔲 |
| 16 | 获取打卡流水 | POST | /open-apis/attendance/v1/user_flows/query | client.attendance.v1.userFlow.query | 🔲 |
| 17 | 获取考勤组列表 | GET | /open-apis/attendance/v1/groups | client.attendance.v1.group.list | 🔲 |
| 18 | 创建考勤组 | POST | /open-apis/attendance/v1/groups | client.attendance.v1.group.create | 🔲 |
| 19 | 获取统计数据 | POST | /open-apis/attendance/v1/user_stats_datas/query | client.attendance.v1.userStatsData.query | 🔲 |
| 20 | 获取班次列表 | GET | /open-apis/attendance/v1/shifts | client.attendance.v1.shift.list | 🔲 |

### 应用管理 App (5 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 21 | 获取应用信息 | GET | /open-apis/application/v6/applications/:app_id | client.application.v6.application.get | 🔲 |
| 22 | 获取应用可用范围 | GET | /open-apis/application/v6/applications/:app_id/app_usage | client.application.v6.applicationAppUsage.get | 🔲 |
| 23 | 查看应用管理员列表 | GET | /open-apis/application/v6/applications/:app_id/contacts | — | 🔲 |
| 24 | 获取多部门应用使用概览 | POST | /open-apis/application/v6/applications/:app_id/department_overview | — | 🔲 |
| 25 | 检查用户是否在可用范围 | GET | /open-apis/application/v6/applications/:app_id/visibility/check_visible | — | 🔲 |

### 身份验证 Auth (5 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 26 | 获取 tenant_access_token | POST | /open-apis/auth/v3/tenant_access_token/internal | — | 🔲 |
| 27 | 获取 app_access_token | POST | /open-apis/auth/v3/app_access_token/internal | — | 🔲 |
| 28 | 重新获取 app_ticket | POST | /open-apis/auth/v3/app_ticket/resend | — | 🔲 |
| 29 | 获取用户 user_access_token | POST | /open-apis/authen/v1/oidc/access_token（默认 OIDC）；/open-apis/authen/v1/access_token（OAUTH_MODE=v1） | client.authen.oidcAccessToken / accessToken | ✅ `scripts/auth/exchange_user_token.cjs` |
| 30 | 刷新 user_access_token | POST | /open-apis/authen/v1/oidc/refresh_access_token；/open-apis/authen/v1/refresh_access_token | client.authen.oidcRefreshAccessToken / refreshAccessToken | ✅ `scripts/auth/refresh_user_token.cjs` |

### 事件订阅 Event (5 API)

| # | API 名称 | HTTP 方法 | 路径 | SDK 方法 | 状态 |
|---|---------|-----------|------|---------|------|
| 31 | 获取事件出口 IP | GET | /open-apis/event/v1/outbound_ip | client.event.v1.outboundIp.list | 🔲 |
| 32 | 重新推送事件 | POST | /open-apis/event/v1/events/resend | — | 🔲 |
| 33 | 获取事件列表 | GET | /open-apis/event/v1/events | — | 🔲 |
| 34 | 创建事件回调 | POST | /open-apis/event/v1/callbacks | — | 🔲 |
| 35 | 获取事件回调列表 | GET | /open-apis/event/v1/callbacks | — | 🔲 |

**其他企业服务小计: 35 API, 已完成脚本 4 / 35**

---

## 统计汇总

| Phase | 模块 | API 数 | 已完成脚本 | 完成率 |
|-------|------|--------|-----------|--------|
| P1 | DocX 文档 | 10 | 10 | 100% |
| P1 | Bitable 多维表格 | 32 | 32 | 100% |
| P2 | Drive 云空间 | 39 | 18 | 46% |
| P2 | Permissions 权限 | 8 | 8 | 100% |
| P2 | Wiki 知识库 | 13 | 13 | 100% |
| P3 | Messages 消息 | 22 | 21 | 95% |
| P3 | Groups 群组 | 20 | 12 | 60% |
| P3 | Contacts 通讯录 | 31 | 31 | 100% |
| P4 | Calendar 日历 | 30 | 23 | 77% |
| P4 | Approval 审批 | 28 | 28 | 100% |
| P4 | Tasks 任务 | 25 | 25 | 100% |
| P5 | Sheets 电子表格 | 15 | 13 | 87% |
| P5 | Comments 文档评论 | 8 | 7 | 88% |
| P5 | Whiteboard 画板 | 5 | 3 | 60% |
| P5 | Cards 消息卡片 | 5 | 3 | 60% |
| P5 | Bot 机器人 | 3 | 0 | 0% |
| P5 | AI 能力 | 10 | 4 | 40% |
| P5 | 其他企业服务 | 35 | 4 | 11% |
| **Total** | **18 模块** | **329** | **255** | **77.5%** |

### 开发进度缺口分析

**已完成 (100%)**:
- P1 DocX: 全部 10 个 REST API 脚本完成
- P1 Bitable: 全部 32 个 REST API 脚本完成
- P2 Permissions: 全部 8 个 REST API 脚本完成
- P2 Wiki: 全部 13 个 REST API 脚本完成
- P3 Contacts: 全部 31 个 REST API 脚本完成
- P4 Approval: 全部 28 个 REST API 脚本完成
- P4 Tasks: 全部 25 个 REST API 脚本完成

**大部分完成 (>50%)**:
- P3 Messages: 21/22 完成 (缺 ephemeral.v1.send)
- P4 Calendar: 23/30 完成 (缺会议室/请假/同步相关 7 个)
- P5 Comments: 7/8 完成 (缺 fileCommentReply.create)
- P5 Sheets: 13/15 完成 (缺 insert_dimension_range + dimension_range)
- P3 Groups: 12/20 完成 (缺 chatManagers/chatMenuTree/chatMenuItem/chatTab 8 个)
- P5 Whiteboard: 3/5 完成 (缺 get/sharing)
- P5 Cards: 3/5 完成 (缺 get_card/get_element)

**部分完成 (<50%)**:
- P2 Drive: 18/39 完成 (缺分片上传、收藏、事件订阅等 21 个)
- P5 AI: 4/10 完成 (缺流式语音识别 + AI 大模型 6 个)
- P5 Mail: 4/8 完成 (其他企业服务中)

**未开始**:
- P5 Bot (SDK namespace 为空)
- P5 Helpdesk, Attendance, App, Auth, Event
