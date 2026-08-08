# Bitable 字段类型参考

## 字段类型枚举

| type | ui_type | 名称 | 说明 |
|------|---------|------|------|
| 1 | Text | 多行文本 | 默认索引字段类型之一 |
| 2 | Number | 数字 | 支持 formatter 控制显示格式 |
| 3 | SingleSelect | 单选 | options 定义选项列表 |
| 4 | MultiSelect | 多选 | options + multiple |
| 5 | DateTime | 日期 | 支持 date_formatter |
| 7 | Checkbox | 复选框 | true/false |
| 11 | User | 人员 | member_type + multiple |
| 13 | PhoneNumber | 电话号码 | 索引字段类型之一 |
| 15 | Url | 超链接 | 索引字段类型之一 |
| 17 | Attachment | 附件 | 需先上传获取 file_token |
| 18 | SingleLink | 单向关联 | table_id 指定关联表 |
| 20 | Formula | 公式 | formula_expression |
| 21 | DuplexLink | 双向关联 | table_id + back_field_name |
| 22 | Location | 地理位置 | input_type: only_mobile / not_limit |
| 23 | GroupChat | 群组 | 群聊字段 |
| 1001 | CreatedTime | 创建时间 | 自动填充 |
| 1002 | ModifiedTime | 最后更新时间 | 自动填充 |
| 1003 | CreatedUser | 创建人 | 自动填充 |
| 1004 | ModifiedUser | 修改人 | 自动填充 |
| 1005 | AutoNumber | 自动编号 | auto_serial 配置 |

附加 ui_type 变体:
| ui_type | 基于 type | 说明 |
|---------|----------|------|
| Barcode | 1 (Text) | 条码 |
| Progress | 2 (Number) | 进度条，需设 min/max |
| Currency | 2 (Number) | 货币，需设 currency_code |
| Rating | 2 (Number) | 评分，需设 rating.symbol |

## 索引字段限制

数据表第一个字段（索引字段）仅支持以下类型：
- 1: 多行文本
- 2: 数字
- 5: 日期
- 13: 电话号码
- 15: 超链接
- 20: 公式
- 22: 地理位置

## Number formatter 格式

| 值 | 显示格式 |
|----|---------|
| "0" | 整数 1234 |
| "0.0" | 一位小数 1234.5 |
| "0.00" | 两位小数 1234.56 |
| "#,##0" | 千分位 1,234 |
| "#,##0.00" | 千分位+两位小数 1,234.56 |
| "0%" | 百分比 12% |
| "0.00%" | 百分比两位 12.34% |

## DateTime formatter 格式

| 值 | 显示格式 |
|----|---------|
| "yyyy/MM/dd" | 2026/03/30 |
| "yyyy-MM-dd" | 2026-03-30 |
| "yyyy/MM/dd HH:mm" | 2026/03/30 14:30 |
| "MM-dd" | 03-30 |

## 记录值写入格式

不同字段类型在创建/更新记录时的值格式：

| 字段类型 | 值格式 | 示例 |
|---------|--------|------|
| Text | string | "Hello" |
| Number | number | 42 |
| SingleSelect | string | "Option A" |
| MultiSelect | string[] | ["A", "B"] |
| DateTime | number (ms timestamp) | 1711785600000 |
| Checkbox | boolean | true |
| User | object[] | [{"id": "ou_xxx"}] |
| Url | object | {"text": "显示文本", "link": "https://..."} |
| Attachment | object[] | [{"file_token": "xxx"}] |
| SingleLink | object[] | [{"record_id": "recXXX"}] |
| Location | object | {"location": "北京市", "pname": "北京"} |

## 搜索记录 filter 语法

```json
{
  "conjunction": "and",
  "conditions": [
    {
      "field_name": "字段名",
      "operator": "is",
      "value": ["值"]
    }
  ]
}
```

### 操作符

| operator | 说明 | 适用类型 |
|----------|------|---------|
| is | 等于 | 所有 |
| isNot | 不等于 | 所有 |
| contains | 包含 | Text, Url |
| doesNotContain | 不包含 | Text, Url |
| isEmpty | 为空 | 所有 |
| isNotEmpty | 不为空 | 所有 |
| isGreater | 大于 | Number, DateTime |
| isLess | 小于 | Number, DateTime |
| isGreaterEqual | 大于等于 | Number, DateTime |
| isLessEqual | 小于等于 | Number, DateTime |

## 排序语法

```json
[
  {
    "field_name": "字段名",
    "desc": true
  }
]
```
