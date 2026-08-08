---
name: huawei-lts-log-search
description: 华为云 LTS（云日志服务）日志检索 skill，通过华为云 SDK 直连查询指定日志组/日志流的日志。支持按 traceId、时间范围、关键字等条件检索，适用于部署在华为云的业务日志查询。当前覆盖批改团队的三个日志组（智批改公共集群、智批改批阅机集群、智批改作业集群）和推荐团队的日志组（lts-tuijian-log），可扩展支持其他团队。
---

# huawei-lts-log-search（华为云 LTS 日志检索）

## 0. 适用范围

本 skill 服务于**部署在华为云的业务日志查询**，通过华为云 LTS（Log Tank Service，云日志服务）SDK 直连查询。

**当前已接入的日志组**：

| 团队 | 日志组名称 | 用途 |
|---|---|---|
| 批改 | 智批改公共集群 | 批改业务公共服务日志 |
| 批改 | 智批改批阅机集群 | 批阅机相关日志 |
| 批改 | 智批改作业集群 | 作业处理相关日志 |
| 推荐 | lts-tuijian-log | 推荐团队 Java 服务日志 |

**扩展方式**：新增团队日志组时，在第 2 节"日志组配置"中添加映射关系即可，无需修改查询逻辑。

## 1. 为什么不走 MCP

华为云官方和第三方社区**均未提供 LTS 专用的 MCP Server**，只提供了 Python SDK（`huaweicloudsdklts`）和其他语言的 SDK。

**因此本 skill 通过 Python 脚本直接调用华为云 LTS SDK，不使用 MCP 工具。**

参考 `recommend-log-search` skill 对自建 ES 的处理方式：直接调用 SDK/REST API，不经过 MCP。

## 2. 日志组配置

### 2.1 认证信息

华为云 LTS 使用 AK/SK（AccessKey/SecretKey）认证，凭证存储在项目根目录的 `.mcp.json` 中：

```json
{
  "huawei_lts": {
    "env": {
      "HUAWEI_ACCESS_KEY": "<AK>",
      "HUAWEI_SECRET_KEY": "<SK>",
      "HUAWEI_PROJECT_ID": "<项目ID>",
      "HUAWEI_REGION": "cn-north-4"
    }
  }
}
```

**读取方式**（Python 脚本）：

```python
import json
import os

# 读取 .mcp.json
with open('.mcp.json', 'r', encoding='utf-8') as f:
    config = json.load(f)

huawei_config = config.get('huawei_lts', {}).get('env', {})
AK = huawei_config.get('HUAWEI_ACCESS_KEY')
SK = huawei_config.get('HUAWEI_SECRET_KEY')
PROJECT_ID = huawei_config.get('HUAWEI_PROJECT_ID')
REGION = huawei_config.get('HUAWEI_REGION', 'cn-north-4')
```

### 2.2 日志组与日志流映射

华为云 LTS 的层级结构：**日志组（LogGroup）→ 日志流（LogStream）**

- **日志组**：类似文件夹，用于组织管理
- **日志流**：实际存储日志的容器，按主题/服务划分

**已知日志组名称**（用户提供的名称，实际查询时需要先通过 API 获取对应的 ID）：

| 日志组名称 | 所属团队 | 备注 |
|---|---|---|
| 智批改公共集群 | 批改 | - |
| 智批改批阅机集群 | 批改 | - |
| 智批改作业集群 | 批改 | - |
| lts-tuijian-log | 推荐 | Java 服务日志 |

**⚠️ 重要**：
- 华为云 LTS API 查询日志时需要使用 **日志组 ID（log_group_id）和日志流 ID（log_stream_id）**，而不是名称
- 首次查询时需要先调用 `ListLogGroups` 获取日志组列表，找到对应名称的 ID
- 日志组下可能包含多个日志流，如果用户没有指定具体日志流，需要列出所有日志流让用户选择，或查询所有日志流后合并结果

## 3. SDK 使用

### 3.1 安装依赖

```bash
pip install huaweicloudsdkcore huaweicloudsdklts
```

### 3.2 初始化客户端

```python
from huaweicloudsdkcore.auth.credentials import BasicCredentials
from huaweicloudsdkcore.exceptions import exceptions
from huaweicloudsdklts.v2 import LtsClient, LtsRegion
from huaweicloudsdklts.v2.region.lts_region import LtsRegion

# 初始化认证
credentials = BasicCredentials(AK, SK, PROJECT_ID)

# 创建 LTS 客户端
client = LtsClient.new_builder() \
    .with_credentials(credentials) \
    .with_region(LtsRegion.value_of(REGION)) \
    .build()
```

### 3.3 列出日志组

```python
from huaweicloudsdklts.v2.model.list_log_groups_request import ListLogGroupsRequest

request = ListLogGroupsRequest()
response = client.list_log_groups(request)
```

### 3.4 列出日志流

```python
from huaweicloudsdklts.v2.model.list_log_streams_request import ListLogStreamsRequest

request = ListLogStreamsRequest(log_group_id="<日志组ID>")
response = client.list_log_streams(request)
```

### 3.5 搜索日志

```python
from huaweicloudsdklts.v2.model.search_logs_request import SearchLogsRequest
from huaweicloudsdklts.v2.model.search_logs_request_body import SearchLogsRequestBody

request = SearchLogsRequest(log_group_id="<日志组ID>", log_stream_id="<日志流ID>")
body = SearchLogsRequestBody(
    start_time=start_timestamp_ms,  # 开始时间，毫秒时间戳
    end_time=end_timestamp_ms,      # 结束时间，毫秒时间戳
    labels={},                       # 过滤条件（可选）
    keywords="trace_id:<traceId>",  # 关键字查询
    is_count=False,                  # False 返回日志内容，True 只返回计数
    line_num="100"                   # 返回条数（字符串类型，最大 5000）
)
request.body = body
response = client.search_logs(request)
```

## 4. 核心查询流程

### 4.1 标准流程（四步）

1. **定位日志组**：根据用户提供的日志组名称（如"智批改公共集群"），调用 `ListLogGroups` 查找对应的 `log_group_id`
2. **定位日志流**：调用 `ListLogStreams` 获取该日志组下的所有日志流，如果用户没有指定具体日志流：
   - 如果只有 1 个日志流，直接使用
   - 如果有多个日志流，列出让用户选择，或查询所有日志流后合并结果
3. **查询日志**：调用 `SearchLogs`，按时间范围 + 关键字（如 `trace_id:<traceId>`）查询
4. **落盘**：将查询结果写入本地 JSON 文件（见第 6 节）

### 4.2 时间参数

- **时间格式**：毫秒时间戳（13 位），UTC 时区
- **时间范围建议**：单次查询建议不超过 24 小时，查询时间过长可能导致超时或返回数据截断

### 4.3 查询语法

华为云 LTS 支持 Lucene 查询语法：

| 场景 | 查询语句示例 |
|---|---|
| 精确匹配 traceId | `trace_id:"f0361e8d93f0436bbbdfa87322e2c41c"` |
| 模糊匹配 | `message:*error*` |
| 范围查询 | `response_time:[1000 TO 2000]` |
| 组合查询 | `trace_id:"xxx" AND level:ERROR` |
| 查询所有 | `*` |

**⚠️ 字段名注意**：
- traceId 在不同服务中的字段名可能不同：`trace_id`、`traceId`、`TRACEID` 等
- 首次查询前建议先查询少量日志（如 `* line_num=10`）查看字段结构

## 5. 查不到时的兜底策略

### 5.1 时间范围兜底

当指定时间范围内查不到日志时：

1. **±1 小时兜底**：先尝试扩大 ±1 小时
2. **±1 天兜底**：如果 ±1 小时仍为 0，再尝试 ±1 天
3. **固定范围**：最多兜底到 ±1 天，不继续扩大

### 5.2 字段名兜底

如果使用 `trace_id` 字段查询为 0，尝试以下常见变体：
- `traceId`
- `TRACEID`
- `TraceId`
- `request_id`（某些服务可能用 requestId 代替 traceId）

字段名验证方式：查询少量日志（`* line_num=10`）检查实际字段结构。

### 5.3 日志流兜底

如果用户指定的日志流查不到，提示用户该日志组下的所有可用日志流，让用户确认是否查询其他日志流。

## 6. 落盘规则

### 6.1 输出目录

- **路径**：`./log-search-output/huawei-lts/`
- 不存在则创建（使用 `Write` 工具或 `os.makedirs`）

### 6.2 文件命名

```
<查询关键字>_<日志组名>_<日志流名>_<时间戳>.json
```

示例：
```
f0361e8d93f0436bbbdfa87322e2c41c_智批改公共集群_app-log_20260807203000.json
```

### 6.3 文件内容

保存完整的 API 响应，至少包含以下字段：

```json
{
  "count": 123,
  "logs": [
    {
      "line_num": "1",
      "content": "{\"timestamp\":\"2026-08-07 20:22:02.469\",\"level\":\"INFO\",\"trace_id\":\"f0361e8d93f0436bbbdfa87322e2c41c\",\"message\":\"请求end: 9ms\"}",
      "labels": {}
    }
  ],
  "metadata": {
    "log_group_name": "智批改公共集群",
    "log_group_id": "xxx",
    "log_stream_name": "app-log",
    "log_stream_id": "xxx",
    "query": "trace_id:\"f0361e8d93f0436bbbdfa87322e2c41c\"",
    "start_time": "2026-08-07 12:00:00",
    "end_time": "2026-08-07 20:30:00",
    "query_timestamp": "2026-08-07 20:30:00"
  }
}
```

### 6.4 重复查询去重

参照 `recommend-log-search` 第 7 节的规则：

- 落盘前检查是否已存在**同查询关键字 + 同日志组 + 同日志流 + 同日期**的文件
- 如果已有文件且 `count` 一致，复用已有文件路径，不重复落盘
- 如果 `count` 不一致，按新时间戳落盘新文件，保留旧文件

## 7. 输出汇总建议

给用户的结果至少包含：

- **命中总数**：`count` 字段
- **时间范围**：实际查询的起止时间（转换为北京时间）
- **关键字段统计**：如 `level` 分布（INFO/WARN/ERROR 各多少条）
- **样例日志**：展示前 3-5 条日志的关键字段
- **落盘文件路径**：完整日志已保存到的文件路径

**不要直接把所有原始日志粘贴到对话中**，完整日志已落盘，用户可以自行查看文件。

## 8. Python 脚本模板

建议在 `.claude/skills/huawei-lts-log-search/` 目录下创建 `query_lts.py` 脚本，封装查询逻辑：

```python
#!/usr/bin/env python3
"""
华为云 LTS 日志查询脚本
用法：python query_lts.py --log-group "智批改公共集群" --keyword "trace_id:xxx" --start "2026-08-07 12:00:00" --end "2026-08-07 20:00:00"
"""
import argparse
import json
import os
from datetime import datetime
from huaweicloudsdkcore.auth.credentials import BasicCredentials
from huaweicloudsdklts.v2 import LtsClient, LtsRegion
from huaweicloudsdklts.v2.model import *

def load_config():
    """从 .mcp.json 读取配置"""
    with open('.mcp.json', 'r', encoding='utf-8') as f:
        config = json.load(f)
    return config.get('huawei_lts', {}).get('env', {})

def init_client(config):
    """初始化 LTS 客户端"""
    credentials = BasicCredentials(
        config['HUAWEI_ACCESS_KEY'],
        config['HUAWEI_SECRET_KEY'],
        config['HUAWEI_PROJECT_ID']
    )
    return LtsClient.new_builder() \
        .with_credentials(credentials) \
        .with_region(LtsRegion.value_of(config.get('HUAWEI_REGION', 'cn-north-4'))) \
        .build()

def find_log_group(client, group_name):
    """根据名称查找日志组 ID"""
    request = ListLogGroupsRequest()
    response = client.list_log_groups(request)
    for group in response.log_groups:
        if group.log_group_name == group_name:
            return group.log_group_id
    return None

def list_log_streams(client, log_group_id):
    """列出日志组下的所有日志流"""
    request = ListLogStreamsRequest(log_group_id=log_group_id)
    response = client.list_log_streams(request)
    return response.log_streams

def search_logs(client, log_group_id, log_stream_id, start_time, end_time, keyword, limit=100):
    """搜索日志"""
    request = SearchLogsRequest(log_group_id=log_group_id, log_stream_id=log_stream_id)
    body = SearchLogsRequestBody(
        start_time=int(start_time.timestamp() * 1000),
        end_time=int(end_time.timestamp() * 1000),
        keywords=keyword,
        is_count=False,
        line_num=str(limit)
    )
    request.body = body
    response = client.search_logs(request)
    return response

def save_result(result, output_dir, filename):
    """保存结果到文件"""
    os.makedirs(output_dir, exist_ok=True)
    filepath = os.path.join(output_dir, filename)
    with open(filepath, 'w', encoding='utf-8') as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
    return filepath

def main():
    parser = argparse.ArgumentParser(description='华为云 LTS 日志查询')
    parser.add_argument('--log-group', required=True, help='日志组名称')
    parser.add_argument('--log-stream', help='日志流名称（可选，不指定则查询所有日志流）')
    parser.add_argument('--keyword', required=True, help='查询关键字，如 trace_id:"xxx"')
    parser.add_argument('--start', required=True, help='开始时间，格式：YYYY-MM-DD HH:MM:SS')
    parser.add_argument('--end', required=True, help='结束时间，格式：YYYY-MM-DD HH:MM:SS')
    parser.add_argument('--limit', type=int, default=100, help='返回条数，默认 100')
    args = parser.parse_args()
    
    # 初始化
    config = load_config()
    client = init_client(config)
    
    # 查找日志组
    log_group_id = find_log_group(client, args.log_group)
    if not log_group_id:
        print(f"错误：未找到日志组 '{args.log_group}'")
        return
    
    # 列出日志流
    log_streams = list_log_streams(client, log_group_id)
    if not log_streams:
        print(f"错误：日志组 '{args.log_group}' 下没有日志流")
        return
    
    # 解析时间
    start_time = datetime.strptime(args.start, '%Y-%m-%d %H:%M:%S')
    end_time = datetime.strptime(args.end, '%Y-%m-%d %H:%M:%S')
    
    # 查询日志
    # （实际实现时需要处理多日志流、分页、兜底等逻辑，此处省略）
    
    print("查询完成")

if __name__ == '__main__':
    main()
```

## 9. 使用示例

### 9.1 查询指定 traceId

用户请求：
```
查询"智批改公共集群"日志组，traceId 为 f0361e8d93f0436bbbdfa87322e2c41c 的日志，时间范围 2026-08-07 12:00 到 20:00
```

执行步骤：
1. 调用 `query_lts.py` 或直接在 Bash 中用 Python 执行查询逻辑
2. 落盘结果到 `./log-search-output/huawei-lts/f0361e8d93f0436bbbdfa87322e2c41c_智批改公共集群_xxx_20260807203000.json`
3. 给用户汇总：命中 X 条，时间分布，关键字段统计，落盘路径

### 9.2 查询日志量统计

用户请求：
```
查询"智批改公共集群"最近 15 分钟有多少条日志
```

执行步骤：
1. 计算时间范围：当前时间 - 15 分钟 到 当前时间
2. 使用 `is_count=True` 查询，只返回计数不返回详细日志
3. 汇总：该时间段共 X 条日志

## 10. 注意事项

### 10.1 时区问题

- 华为云 LTS API 使用 **UTC 时间戳**
- 用户通常提供 **北京时间**（UTC+8）
- 转换公式：`北京时间 - 8小时 = UTC 时间`

### 10.2 查询限制

- 单次查询最多返回 5000 条日志（`line_num` 最大值）
- 如果结果超过 5000 条，需要分页查询或缩小时间范围
- 查询时间跨度建议不超过 24 小时，避免超时

### 10.3 字段名差异

不同服务的日志字段名可能不同，首次查询新日志组时建议：
1. 先查询少量日志（`* line_num=10`）
2. 查看返回的日志结构，确认 traceId 等关键字段的实际名称
3. 记录到本 skill 的 NOTES.md 中供后续参考

### 10.4 错误处理

常见错误：
- **日志组/日志流不存在**：检查名称是否正确，或调用 `ListLogGroups` 列出所有可用日志组
- **认证失败**：检查 `.mcp.json` 中的 AK/SK 是否正确
- **查询超时**：缩小时间范围或减少 `line_num`
- **字段不存在**：使用 `*` 查询少量日志，确认字段名

## 11. 扩展接入新日志组

新增其他团队的日志组时，只需：

1. 在第 2.2 节"日志组与日志流映射"表格中添加新的日志组名称
2. 在 NOTES.md 中记录该日志组的：
   - 所属团队
   - 常用日志流名称
   - traceId 等关键字段的实际名称
   - 特殊查询语法或注意事项

无需修改查询逻辑和脚本。
