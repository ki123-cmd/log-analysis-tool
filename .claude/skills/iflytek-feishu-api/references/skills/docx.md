---
name: iflytek-feishu-api:docx
description: "DocX 文档 API：创建/读取/编辑/删除文档和块。23 个脚本，含高级批量写入、图片/文件插入、分栏布局、表格单元格合并、Mermaid 公式绘图组件、嵌入 sheet/bitable 读写。"
---

# DocX 文档 API

> 23 个脚本：10 个原子 API + 11 个高级脚本（批量写入/表格追加行/图片插入/文件插入/分栏布局/表格合并单元格/Mermaid 公式绘图组件/嵌入 sheet 插入·读取/嵌入 bitable 插入·读取）+ 2 个辅助脚本（outline 大纲 / 按 ID 删块）

## ⚠️ 修改文档的标准流程（务必先读）

**改 ≠ 删全部 + 重写**。原地修改已存在的块，根本不需要删。先扫下面这张速查表，确认你属于哪种场景：

| 场景 | 直接用 | 需要先删？ |
|---|---|---|
| 改某段文字 | `update_block` (update_text_elements) | ❌ |
| 改标题文字 | `update_block` (同上) | ❌ |
| 替换图片 | `update_block` (replace_image) | ❌ |
| 表格单元格改值 | `batch_update_blocks` (update_text_elements 针对 cell block_id) | ❌ |
| 表格加/删行列 | `batch_update_blocks` (insert_table_row / delete_table_rows 等) | ❌ |
| **合并/拆分单元格** | `merge_table_cells.cjs`（推荐） 或 `batch_update_blocks` 的 `merge_table_cells` / `unmerge_table_cells` 操作（底层） | ❌ |
| **插入 Mermaid 图**（流程/时序/思维导图/甘特/饼图等） | `insert_mermaid_widget.cjs`（推荐，调用 i讯飞公式绘图组件 add_ons block_type=40） | ❌ |
| **修改已有 Mermaid 图** | `delete_block_by_id` + `insert_mermaid_widget.cjs` 重建 | ✅（update_add_ons schema 未公开） |
| 修改 callout 颜色/emoji | `batch_update_blocks` (update_callout) | ❌ |
| **修改 callout 内的文字** | `update_block` 改 callout 的 **text 子块**（先 outline_blocks 拿到子块 block_id；callout 自身是容器，update_text_elements 要打到子块上） | ❌ |
| 在某块后插入新内容 | `write_document` AFTER_BLOCK_ID=... 或 `create_block` index=N+1 | ❌ |
| 在文档/某父块开头插入内容 | `write_document` INSERT_INDEX=0 (+ PARENT_BLOCK_ID) | ❌ |
| **插入嵌入电子表格** | `insert_embedded_sheet.cjs`（推荐，自动拆 token 返回 spreadsheet_token+sheet_id） 或 `write_document` 的 `{type:'sheet', row_size, column_size}` | ❌ |
| **插入嵌入多维表格** | `insert_embedded_bitable.cjs`（推荐，自动拆 token 返回 app_token+table_id） 或 `write_document` 的 `{type:'bitable', view_type}` | ❌ |
| **一次创建多个嵌入块**（混合 sheet+bitable+heading/text 等） | `write_document.cjs` 内联，输出的 `embedded_resources` 字段会一次性返回每个嵌入块拆好的 token，比串行调 insert_embedded_* 少 N-1 次进程启动 | ❌ |
| **读取文档内嵌 sheet 数据** | `read_embedded_sheet.cjs`（按 BLOCK_ID/NTH 定位，自动拆 token 调 read_range） | ❌ |
| **读取文档内嵌 bitable 记录** | `read_embedded_bitable.cjs`（按 BLOCK_ID/NTH 定位，自动拆 token 调 search_records） | ❌ |
| **修改嵌入 sheet/bitable 数据** | 拆 token → `scripts/sheet/*` 或 `scripts/bitable/*`；不能用 update_block 改引用块本身 | ❌ |
| 删除某个具体块 | `delete_block_by_id` (按 ID) | — |
| **拆 1 块成多块**（1 段拆成 heading + 多段等结构变化） | `write_document` AFTER_BLOCK_ID=原块 → `delete_block_by_id` 原块 | ✅（先插再删，保证中途失败原块仍在） |
| **合多块成 1 块** | `write_document` AFTER_BLOCK_ID=头块 → `delete_block_by_id` 旧块们 | ✅（同上） |

**标准流程**：

```
Step 1  outline_blocks.cjs       拿到现状 [{block_id, type, parent_id, index, text}, ...]
Step 2  在心里 diff "目标 vs 现状"，确定要改/删/插的 block_id 和位置
Step 3  原子组合：
        - update_block / batch_update_blocks  → 原地改值（不变结构）
        - delete_block_by_id                  → 删某块（无需算 index）
        - write_document AFTER_BLOCK_ID/      → 批量在任意位置插新内容（替代手工算 index）
          INSERT_INDEX
        - create_block index=N                → 单块原子插入（低层，复杂结构仍用）
```

**仅当**整篇文档要推倒重写时，才用 `delete_block_by_id` 删全部 + `write_document` 重建。否则一律走上面的原子组合。

**认证模式**：全部脚本在调用 DocX / Drive 相关 SDK 时均按 `IFLYTEK_AUTH_MODE` 解析第二参数，默认 **`tenant`**。访问「仅本人可见」文档或走云盘上传（`insert_image` / `insert_file`）时，请显式使用 **`IFLYTEK_AUTH_MODE=user`**；若希望本地有 token 就自动带上，可配 `defaultAuthMode: "auto"` 或临时设 **`IFLYTEK_AUTH_MODE=auto`**。`auto` 仍需 `userAuthExtension: true` 才会读取本地 token。用户权限 scope 请在 `config.oauthScope` 中包含 `docx:document`（或只读 `docx:document:readonly`）及按需的 `drive:drive`，并在开放平台为应用申请对应用户权限。

## 文档操作 (4 API)

### 创建文档
```bash
DOC_TITLE='测试文档' node scripts/docx/create_document.cjs
# 可选: FOLDER_TOKEN='fldcnXXX'
# 未传 FOLDER_TOKEN 时回落到 config.defaultFolderToken；二者均空则落根目录
# 输出: { document_id, revision_id, title, url }
```

### 获取文档信息
```bash
DOC_ID='doxrzXXX' node scripts/docx/get_document.cjs
# 仅本人可见文档请改为:
# IFLYTEK_AUTH_MODE='user' DOC_ID='doxrzXXX' node scripts/docx/get_document.cjs
# 输出: { document_id, revision_id, title }
```

### 获取纯文本内容
```bash
IFLYTEK_AUTH_MODE='user' DOC_ID='doxrzXXX' node scripts/docx/get_raw_content.cjs
# 可选: DOC_LANG=0 (0=中文 1=英文 2=日文)
# 仅本人可见文档建议显式使用 IFLYTEK_AUTH_MODE=user（与 get_document 一致）
# 输出: { content: "全文纯文本..." }
```

### 获取所有块
```bash
DOC_ID='doxrzXXX' node scripts/docx/list_blocks.cjs
# 输出: { total: N, blocks: [{block_id, block_type, ...完整字段}, ...] }
# 自动处理分页；输出每块完整字段（含样式/属性/嵌套），整篇文档可达几十 KB
```

### 获取文档大纲（精简字段，定位用）⭐ 修改文档前先调这个
```bash
DOC_ID='doxrzXXX' node scripts/docx/outline_blocks.cjs
# 输出: { total: N, blocks: [{block_id, type, type_code, parent_id, index, text}, ...] }
#   - type: 人类可读类型名 (heading2/text/bullet/table 等)
#   - index: 在父块 children 中的位置（直接用于 create_block index=N / delete_blocks 的 START_INDEX）
#   - text: 前 80 字符预览
# 适合给 Agent 一眼看清结构，避免 list_blocks 全字段 dump 浪费 context
```

## 块操作 (6 API)

### 获取块内容
```bash
DOC_ID='doxrzXXX' BLOCK_ID='blkXXX' node scripts/docx/get_block.cjs
```

### 创建块
```bash
DOC_ID='doxrzXXX' BLOCK_ID='doxrzXXX' node scripts/docx/create_block.cjs <<'EOF'
{
  "children": [{ "block_type": 2, "text": { "elements": [{"text_run": {"content": "Hello"}}], "style": {"align": 1} } }],
  "index": -1
}
EOF
# BLOCK_ID = 父块 ID（文档根 = DOC_ID）
```

### 更新块
```bash
DOC_ID='doxrzXXX' BLOCK_ID='blkXXX' node scripts/docx/update_block.cjs <<'EOF'
{ "update_text_elements": { "elements": [...] } }
EOF
# 按操作类型选择 JSON 内容:
# 更新文本: { "update_text_elements": { "elements": [...] } }
# 替换图片: { "replace_image": { "token": "xxx", "width": 800, "height": 600 } }
```

### 批量修改块（支持文本/表格/图片/高亮块等多种操作）
```bash
DOC_ID='doxrzXXX' node scripts/docx/batch_update_blocks.cjs <<'EOF'
{ "requests": [{ "block_id": "blkXXX", "<操作类型>": {...} }] }
EOF
```

支持的操作类型：

| 操作 | 用途 | 参数 |
|------|------|------|
| `update_text_elements` | 更新文本内容 | `{ elements: [...], style: {align:1} }` |
| `replace_image` | 替换图片 | `{ token, width, height }` |
| `insert_table_row` | 表格插入行 | `{ row_index, insert_count }` |
| `insert_table_column` | 表格插入列 | `{ column_index, insert_count }` |
| `delete_table_rows` | 表格删除行 | `{ row_start_index, row_end_index }`（左闭右开） |
| `delete_table_columns` | 表格删除列 | `{ column_start_index, column_end_index }`（左闭右开） |
| `merge_table_cells` | 合并单元格 | `{ row_start_index, row_end_index, column_start_index, column_end_index }`（左闭右开）💡 推荐用 `merge_table_cells.cjs` 便捷脚本 |
| `unmerge_table_cells` | 拆分单元格 | `{ row_index, column_index }` 💡 推荐用 `merge_table_cells.cjs` 便捷脚本 |
| `update_callout` | 修改高亮块 | `{ background_color, border_color, emoji_id }` |

注意：`insert_table_row` 后新单元格为空，需 `get_block.cjs` 获取新 cells，再用 `update_text_elements` 填充。
`append_table_rows.cjs` 封装了"插入行+填充"的完整流程，更推荐直接使用。

### 获取子块
```bash
DOC_ID='doxrzXXX' BLOCK_ID='blkXXX' node scripts/docx/get_block_children.cjs
# 自动处理分页
```

### 删除块（按 index 范围）
```bash
DOC_ID='doxrzXXX' BLOCK_ID='doxrzXXX' START_INDEX=0 END_INDEX=3 node scripts/docx/delete_blocks.cjs
# BLOCK_ID = 父块 ID, START_INDEX/END_INDEX = 要删除的子块索引范围（左闭右开）
# 适合：连续范围删除（高效，单次 API）；要求已知父块 ID 和精确 index
```

### 删除块（按 block_id）⭐ 推荐
```bash
DOC_ID='doxrzXXX' BLOCK_ID='blkXXX' node scripts/docx/delete_block_by_id.cjs
# 多个：BLOCK_IDS='blkA,blkB,blkC' node scripts/docx/delete_block_by_id.cjs
# 内部自动 list_blocks → 解析每个 block 的 (parent_id, index) → 同父按 index 降序删除（避免偏移）
# 拒绝删文档根块（page），block_id 不存在会报错
```

## 块类型速查

`write_document.cjs` 和 `append_table_rows.cjs` 共用以下块类型格式：

| type | 必填 | 可选 | JSON 示例 |
|------|------|------|----------|
| `heading1`~`heading9` | text | — | `{"type":"heading2","text":"标题"}` |
| `text` | text | bold | `{"type":"text","text":"正文","bold":true}` |
| `bullet` | text | — | `{"type":"bullet","text":"无序列表项"}` |
| `ordered` | text | — | `{"type":"ordered","text":"有序列表项"}` |
| `code` | text | language | `{"type":"code","text":"console.log()","language":1}` |
| `quote` | text | — | `{"type":"quote","text":"引用"}` |
| `callout` | text | emoji,bg,border | `{"type":"callout","text":"提示","emoji":"bulb","bg":4,"border":4}` |
| `table` | data | header_row,align,column_width | 见下方表格说明 |
| `image` | path | file_name | `{"type":"image","path":"/path/to/photo.png"}` |
| `file` | path | file_name | `{"type":"file","path":"/path/to/doc.pdf"}` |
| `divider` | — | — | `{"type":"divider"}` |

所有含 text 的类型支持 `{{mention:ou_xxx}}` 内联 @人（code 除外）。

### 表格单元格三种格式

表格的 `data` 是二维数组，单元格值支持：

| 格式 | 效果 | 示例 |
|------|------|------|
| `"字符串"` | 纯文本 | `"普通内容"` |
| `["a","b","c"]` | 有序列表 | `["步骤一","步骤二","步骤三"]` |
| `[{type,text},...]` | 任意块组合 | `[{"type":"bullet","text":"要点"},{"type":"ordered","text":"步骤"}]` |

```json
{"type":"table","data":[
  ["版本","日期","更新内容"],
  ["v1.0","2026-03-30","初版发布"],
  ["v1.3","2026-04-03",["图片插入","文件插入","分栏布局"]]
],"header_row":true}
```

`append_table_rows.cjs` 的 `rows` 数组同样支持这三种单元格格式。

### 行内富样式（mixed bold / italic / color / link）

`write_document.cjs` 和 `append_table_rows.cjs` 的 text/heading/bullet/ordered/quote 类型块支持用 `elements` 数组取代 `text` + `bold` 整段开关，表达**单段内的混合样式**（同一行一部分加粗、一部分斜体、一部分变色或带链接）：

```json
{"type":"text","elements":[
  {"content":"前段普通文字 "},
  {"content":"加粗+红色", "bold":true, "text_color":5},
  {"content":"，斜体", "italic":true},
  {"content":"，", "underline":true},
  {"content":"链接", "link":{"url":"https://example.com"}}
]}
```

每个 element 的 `content` 之外的字段全部透传给 `text_run.text_element_style`，可用字段见 `references/docx-block-types.md` 的 text_element_style 表（bold/italic/underline/strikethrough/inline_code/background_color/text_color/link）。

`text_color` / `background_color` 取值是飞书调色板枚举：**`text_color` 仅 1-7**（红橙黄绿蓝紫灰），**`background_color` 接受 1-14**（1-7 浅色 + 8-14 深色，颜色顺序同 text_color）。完整 RGB 对应表见 `references/docx-block-types.md` 的 text_element_style 章节。

常用速记：`text_color:1=红 / 4=绿 / 5=蓝 / 7=灰`；`background_color:1=浅红 / 8=深红`。

**协议优先级**：`elements` 存在时优先使用，否则走旧的 `text` + `bold` 路径（**100% 向后兼容**）。

**与 mention 共用**：`write_document.cjs` 的 `text` 字符串路径仍支持 `{{mention:ou_xxx}}` 占位符；`elements` 数组路径不解析占位符，需要 @人时直接传 `{"mention_user_id":"ou_xxx"}` 元素：

```json
{"type":"text","elements":[
  {"content":"通知 "},
  {"mention_user_id":"ou_xxx"},
  {"content":" 处理：", "bold":true}
]}
```

**表格 cell 内的混合样式**：cell 内容是 `[{type,...}]` 数组形式时，每个块都可以用 elements 协议，例如本仓库 v1.8 版本记录行：

```json
[
  {"type":"ordered","text":"defaultFolderToken 全局默认目录配置"},
  {"type":"ordered","text":"单元格合并（DocX 表格 + Sheet）"},
  {"type":"ordered","elements":[
    {"content":"⭐ Mermaid 公式绘图组件接入"},
    {"content":"（绘图默认走该路径，不走画板）", "bold":true}
  ]}
]
```

**修改已有块的 elements**（不创建新块）：用 `batch_update_blocks.cjs` 的 `update_text_elements` 操作，elements 字段直接接受底层 API schema（每个 element 是 `{text_run:{content, text_element_style:{...}}}`）：

```bash
DOC_ID='doxrzXXX' node scripts/docx/batch_update_blocks.cjs <<'EOF'
{ "requests": [{ "block_id": "blkXXX", "update_text_elements": {
  "elements": [
    {"text_run":{"content":"前段普通"}},
    {"text_run":{"content":"后段加粗", "text_element_style":{"bold":true}}}
  ]
}}]}
EOF
```

### 常用 Emoji ID

> 完整列表（942 个）：`references/emoji-enumeration.md`

bulb💡 rocket🚀 star⭐ fire🔥 check✅ warning⚠️ target🎯 heart❤️ thumbsup👍 tada🎉 memo📝 chart_increasing📈 mag🔍 eyes👀 package📦 bell🔔 link🔗 lock🔒 calendar📅 muscle💪 hammer_and_wrench🛠️ thinking_face🤔 info ℹ️ book📖

## 批量写入（推荐用于生成完整文档内容）

```bash
# 默认：追加到文档末尾
DOC_ID='doxrzXXX' node scripts/docx/write_document.cjs <<'EOF'
{ "blocks": [...] }
EOF

# 插入到指定块之后（最常用的中间插入方式，自动查 parent_id 和 index+1）
DOC_ID='doxrzXXX' AFTER_BLOCK_ID='blkXXX' node scripts/docx/write_document.cjs <<'EOF'
{ "blocks": [...] }
EOF

# 精确控制父块和索引（AFTER_BLOCK_ID 不方便时用）
# INSERT_INDEX=0 插入到开头；-1 追加末尾；N 插入到第 N 位
DOC_ID='doxrzXXX' PARENT_BLOCK_ID='doxrzXXX' INSERT_INDEX=0 \
  node scripts/docx/write_document.cjs <<'EOF'
{ "blocks": [...] }
EOF
```

`write_document.cjs` 自动处理以下复杂场景：
- 逐块写入（API 不支持大批量一次性提交）
- **插入位置**：`AFTER_BLOCK_ID` / `PARENT_BLOCK_ID+INSERT_INDEX` / 默认末尾，多块连续插入时自动递增 index 保持顺序
- callout / table_cell 更新自带空子块（避免空行）
- 表格超 9 行自动用 `insert_table_row` 追加（调用方无需关心）
- 表头行默认开启 + 居中对齐
- 列宽不传则按内容长度加权自动计算
- 支持 `{{mention:ou_xxx}}` 在文本中内联 @人

**拆块 / 合块典型操作（结构变化）**：

```bash
# 把 1 个长段落拆成标题 + 2 段：先在原块后插入新结构，再删原块
DOC_ID='doxrzXXX' AFTER_BLOCK_ID='<原块 id>' node scripts/docx/write_document.cjs <<'EOF'
{ "blocks": [
  {"type":"heading3","text":"新标题"},
  {"type":"text","text":"第一段"},
  {"type":"text","text":"第二段"}
]}
EOF
DOC_ID='doxrzXXX' BLOCK_ID='<原块 id>' node scripts/docx/delete_block_by_id.cjs
```
先插后删的好处：中途失败时原块还在，不会把文档写坏。

```json
{
  "blocks": [
    { "type": "heading2", "text": "标题" },
    { "type": "text", "text": "段落内容，可以 {{mention:ou_xxx}} 某人" },
    { "type": "bullet", "text": "列表项" },
    { "type": "ordered", "text": "有序列表项" },
    { "type": "callout", "text": "提示内容", "emoji": "rocket", "bg": 2, "border": 2 },
    { "type": "table", "data": [["列1","列2"],["值1","值2"]] },
    { "type": "code", "text": "console.log('hello')", "language": 1 },
    { "type": "quote", "text": "引用文本" },
    { "type": "divider" }
  ]
}
```

### 各类型参数说明

| type | 必填 | 可选参数 |
|------|------|---------|
| `heading1`-`heading9` | text | — |
| `text` | text | bold (boolean) |
| `bullet` / `ordered` | text | — |
| `code` | text | language (默认1=PlainText) |
| `quote` | text | — |
| `callout` | text | emoji(默认'book'), bg(1-14), border(1-14) |
| `table` | data(二维数组) | column_width, header_row(默认true), align(1左/2中/3右, 默认2) |
| `image` | path(本地文件路径) | file_name |
| `file` | path(本地文件路径) | file_name |
| `divider` | — | — |

所有含 text 的类型都支持 `{{mention:ou_xxx}}` 内联 @人（code 除外）。

### table 详细说明

- **data**: 二维数组，第一行为表头（自动加粗）
- **column_width**: 各列宽度数组（总宽约700），不传则按内容加权自动计算
- **header_row**: 默认 true，首行显示为平台表头样式
- **align**: 单元格对齐，1=左 2=居中(默认) 3=右
- **超 9 行**: 自动处理（创建 9 行 + insert_table_row 逐行追加），无需关心

## 插入图片（三步自动化）

```bash
DOC_ID='doxrzXXX' FILE_PATH='/path/to/photo.png' node scripts/docx/insert_image.cjs
# 可选: FILE_NAME='自定义名.png' BLOCK_ID='blkXXX' INDEX=3
# 输出: { block_id, file_token, document_id }
```

自动执行三步流程：创建空 Image Block → 上传图片素材 → patch replace_image。
`write_document.cjs` 也支持 image 类型：`{ "type": "image", "path": "/path/to/photo.png" }`

## 插入文件/附件（三步自动化）

```bash
DOC_ID='doxrzXXX' FILE_PATH='/path/to/report.pdf' node scripts/docx/insert_file.cjs
# 可选: FILE_NAME='报告.pdf' BLOCK_ID='blkXXX' INDEX=3
# 输出: { block_id, view_block_id, file_token, document_id }
```

自动执行三步流程：创建空 File Block → 上传文件素材 → patch replace_file。
注意：File Block 会被 View Block(type 33) 包裹，脚本自动处理。
`write_document.cjs` 也支持 file 类型：`{ "type": "file", "path": "/path/to/report.pdf" }`

## 插入分栏布局（Grid Block）

```bash
# 创建空分栏
DOC_ID='doxrzXXX' COLUMN_COUNT=2 node scripts/docx/insert_grid.cjs

# 创建分栏并填充内容
DOC_ID='doxrzXXX' COLUMN_COUNT=2 node scripts/docx/insert_grid.cjs <<'EOF'
{ "columns": [
  [{ "type": "text", "text": "左列内容" }, { "type": "bullet", "text": "要点1" }],
  [{ "type": "text", "text": "右列内容" }]
]}
EOF
# 可选: BLOCK_ID='blkXXX' INDEX=3
# 输出: { grid_block_id, column_block_ids, columns_filled }
```

支持的列内容块类型：text, heading1-9, bullet, ordered, code, quote, divider。
自动清理各列创建时的默认空 text block。

## 向已有表格追加行

```bash
DOC_ID='doxrzXXX' node scripts/docx/append_table_rows.cjs <<'EOF'
{ "rows": [["v1.2", "2026-04-03", "新功能说明"]] }
EOF
# 不传 TABLE_BLOCK_ID 时自动查找文档中最后一个表格
# 指定表格: TABLE_BLOCK_ID='blkXXX'
# 可选: align (1=左 2=居中 3=右, 默认2)
# 输出: { table_block_id, rows_before, rows_added, rows_after }
```

适用场景：版本记录表追加行、数据表追加行等。避免 write_document.cjs 在末尾追加新表格的问题。

## 合并/拆分表格单元格

**仅作用于 DocX 文档内的表格块**（block_type=31）。电子表格(Sheet)的合并入口在 `scripts/sheet/merge_cells.cjs`，二者不要混用。

`BLOCK_ID` 是「表格块」自己的 block_id，不是单元格(cell) 的 id。索引区间均为左闭右开，与 `batch_update_blocks` 的 `insert_table_row` / `delete_table_rows` 等约定一致。

```bash
# 合并：第 1-2 行、第 0 列（左闭右开 → 实际占两行一列）
DOC_ID='doxrzXXX' BLOCK_ID='blkTableXXX' \
  node scripts/docx/merge_table_cells.cjs <<'EOF'
{ "row_start_index": 1, "row_end_index": 3, "column_start_index": 0, "column_end_index": 1 }
EOF

# 拆分：拆开位于第 1 行第 0 列的合并单元格
DOC_ID='doxrzXXX' BLOCK_ID='blkTableXXX' ACTION=unmerge \
  node scripts/docx/merge_table_cells.cjs <<'EOF'
{ "row_index": 1, "column_index": 0 }
EOF
# 输出: { ok, document_id, block_id, action, document_revision_id, ... }
```

底层等价于 `batch_update_blocks.cjs` 的 `merge_table_cells` / `unmerge_table_cells` 操作；新脚本只是便捷封装，避免漏看入口。

## 嵌入 sheet / bitable 引用块（block_type=30 / 18）

文档里嵌入的电子表格和多维表格是「**引用块**」 — 块本身只承载引用，背后由文档维护一个**隐藏容器文件**（同文档多次嵌入共享一个容器）。i讯飞实例与公开 Lark 文档差异较大（17 已废弃、18 才是 bitable、sheet 必传 row_size+column_size、token 是复合格式），底层细节见 `references/docx-block-types.md`「嵌入 sheet / bitable 引用块」一节。

### 复合 token 必须拆分

`list_blocks.cjs` 返回的 `sheet.token` / `bitable.token` 是 `{容器 token}_{内部 id}` 复合形式：

```
sheet:   shtrz2pEZtmQPP9rvQ1l6nxuPXc_USBbVB
         └─ spreadsheet_token ─┘ └sheet_id┘
bitable: basrzsbdHLsygvKweVFzOeIwhI5_tbleBwZIQVXQVo69
         └────── app_token ──────┘ └─ table_id ──┘
```

**直接把整 token 喂给 `scripts/sheet/*` 或 `scripts/bitable/*` 必报 `1310251 Path param invalid`**。本节的所有便捷脚本已经自动按 `_` 拆分。

`outline_blocks.cjs` 输出 sheet/bitable 块时已把拆好的 `spreadsheet=... sheet_id=...` / `app=... table_id=...` 放在 `text` 字段，可一眼看到。

### 插入嵌入块（两种方式）

**便捷脚本**（输出已拆 token + 直接可用的后续命令 hints）：

```bash
# 嵌入 sheet（row_size + column_size 必填）
DOC_ID='doxrzXXX' ROW_SIZE=10 COLUMN_SIZE=5 node scripts/docx/insert_embedded_sheet.cjs
# 可选 BLOCK_ID/INDEX/AFTER_BLOCK_ID 控制插入位置
# 输出: { block_id, spreadsheet_token, sheet_id, raw_token, hints:{read,write,append,query_sheets} }

# 嵌入 bitable（view_type 必填，1=Grid 默认 / 2=Kanban）
DOC_ID='doxrzXXX' VIEW_TYPE=1 node scripts/docx/insert_embedded_bitable.cjs
# 输出: { block_id, app_token, table_id, raw_token, hints:{list_fields,search_records,add_record} }
```

**`write_document.cjs` 内联**（在批量内容流中嵌入）：

```bash
DOC_ID='doxrzXXX' node scripts/docx/write_document.cjs <<'EOF'
{ "blocks": [
  { "type": "heading2", "text": "数据区" },
  { "type": "sheet",   "row_size": 10, "column_size": 5 },
  { "type": "bitable", "view_type": 1 }
]}
EOF
# 输出在原有 ok/fail 之外新增 embedded_resources: [{type, block_id, spreadsheet_token/app_token, sheet_id/table_id, raw_token}]
```

嵌入 bitable 的「默认空记录」已由脚本自动处理 — i讯飞实例在 API 新建 bitable table 时自带数条 `fields:{}` 空记录，`insert_embedded_bitable.cjs` 与 `write_document.cjs` 在创建块后会自动清理（与 `scripts/bitable/create_app.cjs` 同款契约），输出里的 `cleaned_empty_records` 字段会告知清掉了多少条。`read_embedded_bitable` 的 `total` 就是真实业务记录数。

### 读取嵌入块（便捷脚本）

```bash
# 默认读第 1 个 sheet block，整张表读出来
DOC_ID='doxrzXXX' node scripts/docx/read_embedded_sheet.cjs
# 精确指定 + 限定范围
DOC_ID='doxrzXXX' BLOCK_ID='blkXXX' CELL_RANGE='A1:E10' node scripts/docx/read_embedded_sheet.cjs
# 文档中第 2 个 sheet 块
DOC_ID='doxrzXXX' NTH=2 node scripts/docx/read_embedded_sheet.cjs
# 输出: { block_id, spreadsheet_token, sheet_id, range, valueRange:{values,...} }

# 默认读第 1 个 bitable block 的全部记录
DOC_ID='doxrzXXX' node scripts/docx/read_embedded_bitable.cjs
# 带 filter / sort / field_names（透传给 appTableRecord.search）
DOC_ID='doxrzXXX' node scripts/docx/read_embedded_bitable.cjs <<'EOF'
{ "field_names": ["test","文本 1"], "filter": {...} }
EOF
# 输出: { block_id, app_token, table_id, fields, records, has_more, page_token, total }
```

### 修改嵌入块数据（拆 token 走原生 API）

引用块本身**不能用 `update_block` 改**（schema 无该操作，调用一律 1770001）。所有数据修改通过拆 token 后的原生 API：

```bash
# 内嵌 sheet 写入（拆出 spreadsheet_token + sheet_id 后）
SPREADSHEET_TOKEN='shtrz2pEZtmQPP9rvQ1l6nxuPXc' RANGE='USBbVB!A1:C1' \
  node scripts/sheet/write_range.cjs <<'EOF'
[["列A","列B","列C"]]
EOF

# 内嵌 bitable 新增记录
APP_TOKEN='basrzsbdHLsygvKweVFzOeIwhI5' TABLE_ID='tbleBwZIQVXQVo69' \
  node scripts/bitable/create_record.cjs <<'EOF'
{"fields":{"test":"hello"}}
EOF
```

### 删除嵌入块的行为差异 ⚠️

| 操作 | 删 block？ | 清理底层文件？ |
|---|---|---|
| `delete_block_by_id` 删 bitable block | ✅ | ✅ 同步删 table |
| `delete_block_by_id` 删 sheet block | ✅ | ⚠️ 不删 worksheet（**残留在隐藏容器中**） |

如要彻底清理 sheet worksheet 需另外调 sheets v2 worksheet 删除 API（本技能尚未封装）。

**整文档删除也不会清隐藏容器**：`scripts/drive/delete_file.cjs` 删 docx 后，隐藏的 spreadsheet/bitable 容器**仍在用户云空间中**（无显式入口但 token 仍可访问）。如果会反复创建-删除含嵌入块的文档，先用 `outline_blocks` 拿到容器 token，再 `delete_file.cjs FILE_TYPE=sheet/bitable` 清干净。

## 插入公式绘图小组件 (Mermaid)

i讯飞文档原生「公式绘图小组件」即 **add_ons block (block_type=40)** + 固定 `component_type_id=blk_631fefbbae02400430b8f9f4`，record 字段为 JSON 字符串 `{ data, theme, view }`。**支持 Mermaid 全部图形**：sequenceDiagram / flowchart / graph / classDiagram / stateDiagram / erDiagram / journey / gantt / pie / mindmap / timeline / gitGraph 等。

```bash
# 默认：追加到文档末尾
DOC_ID='doxrzXXX' node scripts/docx/insert_mermaid_widget.cjs <<'EOF'
{ "data": "graph TD\nA[开始]-->B{判断}\nB-->|是|C[处理]\nB-->|否|D[结束]" }
EOF

# 插入到指定块之后（与 write_document 的 AFTER_BLOCK_ID 同语义）
DOC_ID='doxrzXXX' AFTER_BLOCK_ID='blkXXX' node scripts/docx/insert_mermaid_widget.cjs <<'EOF'
{ "data": "pie title 进度\n  \"已完成\" : 60\n  \"进行中\" : 40" }
EOF

# 精确控制父块和索引
DOC_ID='doxrzXXX' BLOCK_ID='doxrzXXX' INDEX=0 node scripts/docx/insert_mermaid_widget.cjs <<'EOF'
{ "data": "mindmap\n  root((主题))\n    分支A\n    分支B" }
EOF
# 输出: { block_id, block_type:40, document_id, parent_id, index_used, component_type_id, record_data_head, hint }
```

**绘图需求默认走本脚本，不走画板**：

任何 LLM 生成的图（流程图 / 时序图 / 架构图 / 思维导图 / 甘特图 / 饼图 / ER 图 / 状态图 / 类图 等），默认用 `insert_mermaid_widget.cjs`（公式绘图组件），不要默认创建画板。理由：

- **轻量**：随文档存储，无独立 token、无单独权限管理
- **无状态**：源码即视图（Mermaid 字符串），LLM 生成 / 人工修改都直接读写源码
- **修改清晰**：删旧建新（`delete_block_by_id` + 重新插入），不存在画板"节点散乱、增量难以同步"问题

**仅当下列情况才用画板**（`scripts/board/*` 或 lark-whiteboard skill）：

- 已有画板需要读取/编辑现成节点
- 需要多人在同一画布上自由布局协作
- 内容超出 Mermaid 表达能力（自由形状、富图标、手写注释等）

新建文档时**不要**主动建空白画板占位 — 直接 `insert_mermaid_widget.cjs` 一步到位。

**已知限制**：
- **修改 = 删旧建新**：服务端 `update_add_ons` 的 payload schema 未公开（实测 7 种变体全 `1770001 invalid param`），修改请用 `delete_block_by_id.cjs` + 重新 `insert_mermaid_widget.cjs`
- **认证模式**：与其他 DocX 脚本一致按 `IFLYTEK_AUTH_MODE` 解析；目标文档若是用户私域资源（如个人空间下的文档），显式用 `IFLYTEK_AUTH_MODE=user`
- **数据结构**：`add_ons.record` 是 JSON 字符串而非对象，本脚本已自动 `JSON.stringify` 包装

## 注意事项

1. **revision_id**: 所有写操作自动获取最新 revision_id
2. **表格列宽**: 只能在创建时指定，创建后不可修改；不传 column_width 时脚本自动按内容加权计算
3. **容器块空子块**: callout 和 table_cell 创建后自带一个空文本子块。`write_document.cjs` 已自动处理（更新而非新建）。手动调 `create_block.cjs` 向容器写内容时，应先获取已有子块再用 `update_block.cjs` 更新，否则多一行空行
4. **create_block index**: -1=追加到末尾，0=插入到开头
5. **生成完整文档内容**: 优先用 `write_document.cjs`，避免手动处理容器块和表格扩行逻辑
6. **反斜杠转义**: 通过 `node -e` 内联脚本写入含 `\` 的文本时易被吞，建议用 heredoc stdin 传入

## 块类型速查

| block_type | 名称 | 包含文本 |
|-----------|------|---------|
| 2 | text 文本 | ✅ |
| 3-11 | heading1-9 标题 | ✅ |
| 12 | bullet 无序列表 | ✅ |
| 13 | ordered 有序列表 | ✅ |
| 14 | code 代码块 | ✅ |
| 15 | quote 引用 | ✅ |
| 18 | bitable 嵌入多维表格引用 | ❌ |
| 19 | callout 高亮块 | 容器 |
| 22 | divider 分割线 | ❌ |
| 27 | image 图片 | ❌ |
| 30 | sheet 嵌入电子表格引用 | ❌ |
| 31 | table 表格 | 容器 |

> 17 在 i讯飞实例下已废弃（公开 Lark 文档标 17=bitable，本实例已迁到 18）。详见 `references/docx-block-types.md`
