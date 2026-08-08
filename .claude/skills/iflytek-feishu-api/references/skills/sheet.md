---
name: iflytek-feishu-api:sheet
description: "Sheet 电子表格原子 API：表格元数据、数据读写、合并单元格和筛选操作。15 个脚本已支持 IFLYTEK_AUTH_MODE=tenant|user|auto，覆盖 v3 元数据 + v2 数据操作 API。"
---

# Sheet 电子表格 API

> 覆盖电子表格 v3 元数据/筛选 + v2 数据读写/合并单元格 API，共 15 个脚本。
> 所有脚本均支持 `IFLYTEK_AUTH_MODE=tenant|user|auto`。
> v2 数据操作 API 通过 `client.request()` 调用（SDK 无直接方法），但同样支持用户身份第二参数。

## 认证模式

- `IFLYTEK_AUTH_MODE=tenant`：默认，使用应用身份。
- `IFLYTEK_AUTH_MODE=user`：强制用户身份；适合读取或修改仅当前登录用户可见的电子表格。
- `IFLYTEK_AUTH_MODE=auto`：本地存在可用用户 token 时使用用户身份，否则回退到 tenant。
- `auto` 依赖 `config.json` 中 `userAuthExtension=true`，以及已完成 `references/skills/auth.md` 中的 OAuth 闭环。
- 访问“我的表格”“个人目录中的电子表格”“仅我有权限的 sheet”时，优先尝试 `user` 或 `auto`。

示例：

```bash
SPREADSHEET_TOKEN='shtcnXXX' IFLYTEK_AUTH_MODE='user' node scripts/sheet/get_spreadsheet.cjs
```

## 表格操作 (4 API)

### 创建表格
```bash
SHEET_TITLE='Q2 数据汇总' IFLYTEK_AUTH_MODE='user' node scripts/sheet/create_spreadsheet.cjs
# 或：
node scripts/sheet/create_spreadsheet.cjs <<'EOF'
{ "title": "Q2 数据汇总", "folder_token": "fldcnXXX" }
EOF
# 支持 SHEET_TITLE/FOLDER_TOKEN 环境变量或 INPUT_JSON 两种输入
# 优先级: INPUT_JSON.folder_token > FOLDER_TOKEN env > config.defaultFolderToken > 根目录
# 创建后会像 docx/bitable 一样按 config 自动设置 link_share / owner（用户身份创建时默认跳过 owner 转移）
```

### 获取表格元数据
```bash
SPREADSHEET_TOKEN='shtcnXXX' IFLYTEK_AUTH_MODE='auto' node scripts/sheet/get_spreadsheet.cjs
# 输出: { spreadsheet_token, title, url, ... }
```

### 获取工作表
```bash
SPREADSHEET_TOKEN='shtcnXXX' SHEET_ID='0' node scripts/sheet/get_sheet.cjs
# 输出: { sheet_id, title, index, row_count, column_count, ... }
```

### 查询工作表列表
```bash
SPREADSHEET_TOKEN='shtcnXXX' node scripts/sheet/query_sheets.cjs
# 输出: { sheets: [{ sheet_id, title, ... }, ...] }
```

## 数据读写 (5 API, v2)

> ⚠️ 这些 API 使用 v2 接口 + `client.request()`，非 SDK 原生方法。
> ⚠️ 虽然是 v2 接口，但脚本已统一补上用户身份第二参数，可与 `IFLYTEK_AUTH_MODE` 配合使用。
> ⚠️ **写入静默失败陷阱**：写入操作**必须传 `valueInputOption`**（脚本已内置默认 `USER_ENTERED`）。
> 不传时 API 返回 `{}`（空对象），HTTP 200，**看起来成功但数据未写入**。
> 手动调 `client.request()` 时务必在 `params` 中加上。验证写入是否成功：检查响应中 `updatedCells > 0`。

### 读取单个范围
```bash
SPREADSHEET_TOKEN='shtcnXXX' RANGE='sheetId!A1:E10' node scripts/sheet/read_range.cjs
# VALUE_RENDER 可选: ToString (默认) | FormattedValue | UnformattedValue
# 输出: { revision, spreadsheetToken, valueRange: { range, values: [[...], ...] } }
# 访问个人可见工作簿时可加：IFLYTEK_AUTH_MODE='user'
```

### 向单个范围写入数据
```bash
SPREADSHEET_TOKEN='shtcnXXX' RANGE='sheetId!E1:E1' node scripts/sheet/write_range.cjs <<'EOF'
[["耗时"]]
EOF
# 二维数组格式
# VALUE_INPUT 可选: USER_ENTERED (默认) | RAW
# 输出: { revision, updatedCells, updatedRange, ... }
# 仅用户本人可写的表格请显式加 IFLYTEK_AUTH_MODE='user'
```

### 向多个范围批量写入数据
```bash
SPREADSHEET_TOKEN='shtcnXXX' node scripts/sheet/batch_write_range.cjs <<'EOF'
[
  { "range": "sheet1!E1:E1", "values": [["耗时"]] },
  { "range": "sheet2!E1:E1", "values": [["耗时"]] }
]
EOF
# 适合同时写多个 sheet 或不连续范围
```

### 向范围追加数据
```bash
SPREADSHEET_TOKEN='shtcnXXX' RANGE='sheetId!A1:E1' node scripts/sheet/append_range.cjs <<'EOF'
[["张三","问题描述","结论","是","30min"]]
EOF
# 追加到已有数据之后
# INSERT_DATA 可选: INSERT_ROWS (默认, 插入新行) | OVERWRITE (覆盖空行)
```

### 设置单元格样式
```bash
SPREADSHEET_TOKEN='shtcnXXX' node scripts/sheet/set_style.cjs <<'EOF'
{
  "range": "sheetId!A1:E1",
  "style": { "bold": true, "fontSize": 12, "backColor": "#F5F5F5" }
}
EOF
# style 字段: bold, italic, fontSize, foreColor, backColor, hAlign(0左1中2右), vAlign(0上1中2下)
```

## 合并单元格 (2 API, v2)

> ⚠️ **仅作用于电子表格(Sheet)**。如果你要操作 DocX 文档内嵌的表格，请改用 `scripts/docx/merge_table_cells.cjs`。
> v2 接口 + `client.request()`，已支持用户身份第二参数。

### 合并单元格
```bash
SPREADSHEET_TOKEN='shtcnXXX' node scripts/sheet/merge_cells.cjs <<'EOF'
{ "range": "sheetId!A1:C1", "merge_type": "MERGE_ALL" }
EOF
# merge_type 可选: MERGE_ALL (默认) | MERGE_ROWS (按行合并) | MERGE_COLUMNS (按列合并)
# 仅个人可见表格请显式加 IFLYTEK_AUTH_MODE='user'
```

### 拆分（取消合并）单元格
```bash
SPREADSHEET_TOKEN='shtcnXXX' node scripts/sheet/unmerge_cells.cjs <<'EOF'
{ "range": "sheetId!A1:C1" }
EOF
# range 范围内未合并的区域会被忽略，仅拆分已合并部分
```

## 筛选操作 (4 API)

> ⚠️ **schema 区别于"视图筛选(filterView)"** — 这 4 个 API 是 v3 `spreadsheetSheetFilter.*`，每个 sheet 只有一个全局筛选；如果要做"多套独立的筛选视图"得用 v3 `spreadsheetSheetFilterView.*`（本仓库尚未封装）。
> `SHEET_ID` 不是 sheet 的标题名，而是 `query_sheets.cjs` 返回的 `sheet_id`。

**condition 三个核心字段**（create / update 共用，**condition 顶层就要 filter_type 和 expected，不要做嵌套**）：

| 字段 | 必填 | 取值 |
|---|---|---|
| `filter_type` | ✅ | `text` / `number` / `multiValue` / `color` / `clear`（清除某列筛选） |
| `compare_type` | ⭕ | text: `contains`/`notContains`/`equal`/`notEqual`/`startWith`/`endWith`/`empty`/`notEmpty` ; number: `equal`/`greater`/`less`/`between` 等（详见官方筛选指南） |
| `expected` | ✅ | string[]，筛选参数 |

### 创建筛选
```bash
SPREADSHEET_TOKEN='shtcnXXX' SHEET_ID='abc123' node scripts/sheet/create_filter.cjs <<'EOF'
{
  "range": "abc123!A1:D10",
  "col": "A",
  "condition": {
    "filter_type": "text",
    "compare_type": "contains",
    "expected": ["待处理"]
  }
}
EOF
# range = 应用筛选的范围（含表头），格式 sheetId!A1:D10
# col   = 在哪一列做筛选（列字母，非 col_index）
# 一次只能给一列加筛选；同 sheet 多列筛选 → 多次调用 / 改用 update_filter
```

### 获取筛选
```bash
SPREADSHEET_TOKEN='shtcnXXX' SHEET_ID='abc123' node scripts/sheet/get_filter.cjs
# 输出: { sheet_filter_info: { range, filtered_out_rows, filter_infos:[{col, filter_type, ...}] } }
```

### 更新筛选
```bash
SPREADSHEET_TOKEN='shtcnXXX' SHEET_ID='abc123' node scripts/sheet/update_filter.cjs <<'EOF'
{
  "col": "B",
  "condition": {
    "filter_type": "number",
    "compare_type": "greater",
    "expected": ["100"]
  }
}
EOF
# 在已有筛选范围内增/改某列的筛选条件；col 改为 B 即给 B 列加一条
# 注意：与 create 不同 —— update 没有 range 字段，沿用 create 时设的范围
# 清除某列筛选: filter_type="clear"（expected 可传 [""]）
```

### 删除筛选
```bash
SPREADSHEET_TOKEN='shtcnXXX' SHEET_ID='abc123' node scripts/sheet/delete_filter.cjs
# 删除整个 sheet 的筛选（含所有列），不可只删某列
```

## 创建类输出 hints

`create_spreadsheet.cjs` 现在会像 `create_document.cjs` / `create_app.cjs` 一样在输出里附带 `hints`，便于 Agent 直接继续下一步，例如：

- `query_sheets`
- `read_range`
- `write_range`
- `batch_write`

这样拿到新建结果后，无需再回头查子技能文件即可继续写数据。
