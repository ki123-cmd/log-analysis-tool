"""
白泽看板选择器候选表

为每个关键元素提供多个候选选择器（按优先级排序），支持降级策略。
白泽页面改版时，只需在此文件补充/调整候选选择器，无需改动 baize_query.py 逻辑。

优先级原则：data-testid > aria/语义属性 > 稳定 placeholder > 文本匹配 > class 前缀 > 自动生成 ID（最不稳定）
"""

# 每个 key 对应一组候选选择器，按优先级从高到低排列
SELECTORS = {
    # 开始日期输入框
    "date_start_input": [
        '[data-testid="date-start"]',
        'input[placeholder="开始日期"]',
        '.ant-picker-input input:first-child',
    ],
    # 结束日期输入框
    "date_end_input": [
        '[data-testid="date-end"]',
        'input[placeholder="结束日期"]',
        '.ant-picker-input:last-child input',
    ],
    # 服务类型下拉框
    "service_type_select": [
        '[data-testid="service-type-select"]',
        '#rc_select_0',
        '.ant-select-selector',
    ],
    # traceID 文本框
    "trace_id_input": [
        '[data-testid="trace-id-input"]',
        'label:has-text("traceID") + input',
    ],
    # 设备ID（SN）文本框
    "device_id_input": [
        '[data-testid="device-id-input"]',
        'label:has-text("设备ID") + input',
    ],
    # 查询按钮
    "query_button": [
        '[data-testid="query-button"]',
        'button:has-text("查询")',
        '.FoldDivWidgetCore__ItemButton-sc-1b3hv1-3',
        'button.ant-btn-primary',
    ],
}

# 自检必须存在的关键元素（缺失即判定为页面改版）
CRITICAL_ELEMENTS = [
    ("date_start_input", "开始日期输入框"),
    ("query_button", "查询按钮"),
]
