# DocX 块类型参考

## 块类型枚举

| block_type | 名称 | SDK key | 包含文本 | 说明 |
|-----------|------|---------|---------|------|
| 1 | page | - | - | 文档根节点 |
| 2 | text | text | ✅ | 纯文本段落 |
| 3 | heading1 | heading1 | ✅ | 一级标题 |
| 4 | heading2 | heading2 | ✅ | 二级标题 |
| 5 | heading3 | heading3 | ✅ | 三级标题 |
| 6 | heading4 | heading4 | ✅ | 四级标题 |
| 7 | heading5 | heading5 | ✅ | 五级标题 |
| 8 | heading6 | heading6 | ✅ | 六级标题 |
| 9 | heading7 | heading7 | ✅ | 七级标题 |
| 10 | heading8 | heading8 | ✅ | 八级标题 |
| 11 | heading9 | heading9 | ✅ | 九级标题 |
| 12 | bullet | bullet | ✅ | 无序列表 |
| 13 | ordered | ordered | ✅ | 有序列表 |
| 14 | code | code | ✅ | 代码块 |
| 15 | quote | quote | ✅ | 引用块 |
| 16 | todo | todo | ✅ | 待办事项 |
| 17 | (deprecated) | - | ❌ | i讯飞实例下创建/查询/更新全部 1770001（公开 Lark 文档标 17=bitable，已被本实例迁移到 18） |
| 18 | bitable | bitable | ❌ | **多维表格引用**（实测：i讯飞 UI 插入 + API 创建均为 18，挂 `bitable` 字段） |
| 19 | callout | callout | ❌ | 高亮块（新版，容器） |
| 20 | chat_card | chat_card | ❌ | 群名片 |
| 21 | diagram | diagram | ❌ | 流程图/UML |
| 22 | divider | divider | ❌ | 分割线 |
| 23 | file | file | ❌ | 文件块 |
| 24 | grid | grid | ❌ | 分栏 |
| 25 | grid_column | grid_column | ❌ | 分栏列 |
| 26 | iframe | iframe | ❌ | 内嵌网页 |
| 27 | image | image | ❌ | 图片 |
| 28 | isv | isv | ❌ | ISV 旧版小组件 (component_id, component_type_id) — 仅查询，新版改用 40 add_ons |
| 29 | mindnote | mindnote | ❌ | 思维导图 |
| 30 | sheet | sheet | ❌ | **电子表格引用**（创建必填 `sheet.row_size`+`sheet.column_size`） |
| 31 | table | table | ❌ | 表格（容器） |
| 32 | table_cell | table_cell | ❌ | 表格单元格 |
| 33 | view | view | ❌ | 视图 |
| 34 | undefined | - | ❌ | 未定义 |
| 35 | quote_container | quote_container | ❌ | 引用容器 |
| 37 | task | task | ✅ | 任务块 |
| 38 | okr | okr | ❌ | OKR |
| 39 | okr_objective | okr_objective | ❌ | OKR 目标 |
| 40 | add_ons | add_ons | ✅ | 文档小组件（新版，容器）— i讯飞公式绘图组件即此类型，component_type_id=`blk_631fefbbae02400430b8f9f4` 渲染 Mermaid。推荐 `insert_mermaid_widget.cjs`；update_add_ons schema 未公开，修改走"删旧建新" |
| 41 | okr_progress | okr_progress | ❌ | OKR 进度 |
| 43 | board | board | ❌ | 画板 |
| 999 | undefined | - | ❌ | 未支持类型 — 创建/更新均不支持，仅可删除 |

> ⚠️ OKR 系列（38/39/41）的标注沿用历史表，未经本仓库实测。如调查 OKR 块请以实际 `list_blocks.cjs` 输出为准；上方 40 行已根据 i讯飞实例实测修订（block_type=40 是 add_ons 而非 okr_key_result）。17/18 行根据 i讯飞实例 2026-05 实测修订（17 已废弃，18 才是 bitable，与公开 Lark 文档不一致）。

## 嵌入 sheet / bitable 引用块（block_type=30 / 18）

`block_type=30` (sheet) 与 `block_type=18` (bitable) 是「**引用块**」 — 它们在文档中嵌入一个独立的电子表格/多维表格容器文件，块本身只承载引用。本节专门记录 i讯飞实例下的实测约束（与公开 Lark 文档差异较大）。

### 创建必填字段

| block_type | payload | 必填 | 行为 |
|---|---|---|---|
| 30 (sheet) | `sheet.row_size` | ✅ | 单独传 row_size 或 column_size 都报 1770001 |
| 30 (sheet) | `sheet.column_size` | ✅ | 同上 |
| 18 (bitable) | `bitable.view_type` | ✅ | 不传或空对象都报 1770001；1=Grid 数据表 / 2=Kanban 看板。**创建时实例自带数条 `fields:{}` 空记录，`insert_embedded_bitable.cjs` 和 `write_document.cjs` 已自动清理（与 `create_app.cjs` 同款契约）** |

### 复合 token 结构（重要陷阱）

创建后 `block.sheet.token` / `block.bitable.token` 返回的是 **复合 token**，格式 `{容器 token}_{内部 id}`：

```
sheet:   shtrz2pEZtmQPP9rvQ1l6nxuPXc_USBbVB
         └─ spreadsheet_token ─┘ └sheet_id┘

bitable: basrzsbdHLsygvKweVFzOeIwhI5_tbleBwZIQVXQVo69
         └────── app_token ──────┘ └─ table_id ──┘
```

**直接把整 token 喂给 `scripts/sheet/*` 或 `scripts/bitable/*` 必报 `1310251 Path param invalid`**。
正确做法：按下划线拆分后再用 — 参考便捷脚本 `insert_embedded_sheet.cjs` / `read_embedded_sheet.cjs` 的实现，已自动处理。

### 容器复用规律

**同一份文档创建的多个嵌入块共享同一个底层容器文件**：

- 文档内任意数量 sheet block 都落在同一个 `spreadsheet_token` 下，各占一个 worksheet（sheet_id）
- 文档内任意数量 bitable block 都落在同一个 `app_token` 下，各占一个 table（table_id）
- 容器文件由首次创建嵌入块时自动生成，对用户不可见

含义：
- 拿到任一嵌入 sheet block 的 token 拆出来的 `spreadsheet_token`，等于该文档全部嵌入 sheet 的容器 token
- 多个嵌入块可以走批量 API（`batch_write_range`）一起写

### 修改和删除行为

| 操作 | 支持？ | 备注 |
|---|---|---|
| `update_block` / `batch_update_blocks` 改 sheet/bitable 块 | ❌ | SDK schema 无该操作，调用一律 1770001。**改数据走拆 token 后的 sheet/bitable 自身 API** |
| `delete_block_by_id` 删 bitable block | ✅ + ✅ | 删块同时清掉底层 table（实测从 3 个 table 降到 2 个） |
| `delete_block_by_id` 删 sheet block | ✅ + ⚠️ | 删块不清底层 worksheet（**残留**，容器里 sheet_id 还在）。如要彻底清理 worksheet 需另外调 sheets v2 delete API |

**额外的清洁度警告**：删除整个 docx 文档（`scripts/drive/delete_file.cjs`）也**不会**连带清理隐藏的 spreadsheet/bitable 容器文件。容器虽然无显式入口（不在文件夹列表中），但仍占用用户云空间。如果反复创建-删除大量含嵌入块的文档，会累积幽灵容器。彻底清理：先记下 `outline_blocks` 输出里的 `spreadsheet=...` / `app=...`，删 docx 后再用 `scripts/drive/delete_file.cjs FILE_TYPE=sheet/bitable FILE_TOKEN=<容器 token>` 清掉容器。

## 文本元素 (TextElement)

适用于所有包含文本的块（text, heading, bullet, ordered, code, quote, todo）。

| 字段 | 类型 | 说明 |
|------|------|------|
| text_run | object | 纯文本 {content, text_element_style} |
| mention_user | object | @用户 {user_id} |
| mention_doc | object | @文档 {token, obj_type, url} |
| equation | object | 公式 {content} |
| reminder | object | 日期提醒 |
| file | object | 行内文件 |

## text_element_style 样式

| 字段 | 类型 | 说明 |
|------|------|------|
| bold | boolean | 加粗 |
| italic | boolean | 斜体 |
| strikethrough | boolean | 删除线 |
| underline | boolean | 下划线 |
| inline_code | boolean | 行内代码 |
| background_color | number | 背景色（取值 1-14，见下方枚举） |
| text_color | number | 文字色（取值 1-7，见下方枚举） |
| link | object | 超链接 {url} |

### text_color 枚举（1-7）

> **API 仅接受 1-7**，传入 8-14 报 `99992402 field validation failed`。
> 前端 class 命名规则：`textHighlight-{name}-text textHighlight-ccmtoken-doc-textcolor-{token}`。

| text_color | 颜色 | RGB | class token |
|----|------|-----|------|
| 1 | 红 | rgb(216, 57, 49) | red |
| 2 | 橙 | rgb(222, 120, 2) | orange |
| 3 | 黄 | rgb(220, 155, 4) | yellow |
| 4 | 绿 | rgb(46, 161, 33) | green |
| 5 | 蓝 | rgb(36, 91, 219) | blue |
| 6 | 紫 | rgb(100, 37, 208) | purple |
| 7 | 灰 | rgb(100, 106, 115) | gray |

### background_color 枚举（1-14）

> 1-7 是浅色背景（带 alpha 半透明，与文字配合），8-14 是深色背景；颜色顺序与 text_color 一致（红→橙→黄→绿→蓝→紫→灰）。
> class: `text-highlight-background-{name}-{light|dark}-bg`

| background_color | 颜色 | RGB | class token |
|----|------|-----|------|
| 1 | 浅红 | rgb(251, 191, 188) | pink-light |
| 2 | 浅橙 | rgba(254, 212, 164, 0.8) | orange-light |
| 3 | 浅黄 | rgba(255, 246, 122, 0.8) | yellow-light |
| 4 | 浅绿 | rgba(183, 237, 177, 0.8) | green-light |
| 5 | 浅蓝 | rgba(186, 206, 253, 0.7) | blue-light |
| 6 | 浅紫 | rgba(205, 178, 250, 0.7) | purple-light |
| 7 | 浅灰 | rgba(222, 224, 227, 0.8) | gray-light |
| 8 | 深红 | rgb(247, 105, 100) | pink-dark |
| 9 | 深橙 | rgb(255, 165, 61) | orange-dark |
| 10 | 深黄 | rgb(255, 233, 40) | yellow-dark |
| 11 | 深绿 | rgb(98, 210, 86) | green-dark |
| 12 | 深蓝 | rgba(78, 131, 253, 0.55) | blue-dark |
| 13 | 深紫 | rgba(147, 90, 246, 0.55) | purple-dark |
| 14 | 深灰 | rgb(187, 191, 196) | gray-dark |

## Callout (高亮块) 属性

| 字段 | 类型 | 说明 |
|------|------|------|
| background_color | number | 背景色 (1-14) |
| border_color | number | 边框色 (1-14) |
| emoji_id | string | 表情 ID (如 "rocket", "warning") |

注意：callout 是容器块，内容需要通过 create_block 添加子块。

## Table (表格) 属性

| 字段 | 类型 | 说明 |
|------|------|------|
| property.row_size | number | 行数 |
| property.column_size | number | 列数 |
| property.column_width | array | 各列宽度 |
| property.merge_info | array | 合并单元格信息 |

## Image (图片) 属性

| 字段 | 类型 | 说明 |
|------|------|------|
| token | string | 图片 file_token |
| width | number | 宽度 (px) |
| height | number | 高度 (px) |
| align | number | 对齐 1=左 2=中 3=右 |

**插入图片的三步流程**（不能直接创建带 token 的 image block）：
1. 创建空 Image Block: `{ block_type: 27, image: {} }` → 获取 Image BlockID
2. 上传素材: `drive.v1.media.uploadAll` with `parent_type: "docx_image"`, `parent_node: Image BlockID` → 获取 file_token
3. 设置素材: `documentBlock.patch` with `{ replace_image: { token: file_token } }`

推荐使用 `insert_image.cjs` 或 `write_document.cjs` 的 `image` 类型自动完成。

## File (文件/附件) 属性

| 字段 | 类型 | 说明 |
|------|------|------|
| name | string | 文件名 |
| token | string | 文件 file_token |

**插入文件的三步流程**（与图片类似，但 File Block 会被 View Block 包裹）：
1. 创建空 File Block: `{ block_type: 23, file: { token: "" } }` → 返回 View Block(type 33)，File Block ID 在其 children 中
2. 上传素材: `drive.v1.media.uploadAll` with `parent_type: "docx_file"`, `parent_node: File BlockID`
3. 设置素材: `documentBlock.patch` with `{ replace_file: { token: file_token } }`

推荐使用 `insert_file.cjs` 或 `write_document.cjs` 的 `file` 类型自动完成。

## Grid (分栏) 属性

| 字段 | 类型 | 说明 |
|------|------|------|
| column_size | number | 列数 |

创建后返回 Grid Block，其 children 为各列的 Grid Column Block ID。向列中添加内容需以 Grid Column Block ID 为 parent 调用创建块接口。推荐使用 `insert_grid.cjs` 自动完成。

## 常用 Emoji ID

> 完整列表（942 个）见 `references/emoji-enumeration.md`

| emoji_id | 表情 | emoji_id | 表情 | emoji_id | 表情 |
|----------|------|----------|------|----------|------|
| rocket | 🚀 | warning | ⚠️ | check | ✅ |
| bulb | 💡 | book | 📖 | fire | 🔥 |
| star | ⭐ | heart | ❤️ | thumbsup | 👍 |
| info | ℹ️ | memo | 📝 | chart_increasing | 📈 |
| target | 🎯 | mag | 🔍 | hammer_and_wrench | 🛠️ |
| package | 📦 | bell | 🔔 | calendar | 📅 |
| link | 🔗 | lock | 🔒 | eyes | 👀 |
| tada | 🎉 | thinking_face | 🤔 | muscle | 💪 |
