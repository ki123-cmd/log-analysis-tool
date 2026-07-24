"""
白泽日志检索脚本

封装白泽看板的 Playwright 交互逻辑，提供简单的查询接口。
"""

import os
from playwright.sync_api import Page, TimeoutError as PlaywrightTimeoutError
import time
from typing import List, Dict, Optional

from .exceptions import NoLogsFoundError, ParseError, NetworkError
from .baize_selectors import SELECTORS, CRITICAL_ELEMENTS


class BaizeQuerier:
    """白泽日志查询器"""

    # 默认白泽看板地址，可通过环境变量 BAIZE_DASHBOARD_URL 覆盖
    DEFAULT_URL = "https://baize.changyan.com/shareDashboard/d84da9ecd5d04d7cb1406c1ac79a4105?type=NONE"

    # 服务类型选项（下拉框）
    SERVICE_TYPES = ['llm', '助手', '智能体', 'ai-server', '智批改']

    def __init__(self, page: Page, dashboard_url: Optional[str] = None):
        """
        Args:
            page: Playwright Page 对象（用户已登录）
            dashboard_url: 白泽看板地址（可选，默认从环境变量 BAIZE_DASHBOARD_URL 读取）
        """
        self.page = page
        self.url = dashboard_url or os.getenv('BAIZE_DASHBOARD_URL', self.DEFAULT_URL)

    def query_logs(
        self,
        trace_id: str,
        date: str,
        sn: Optional[str] = None,
        service_type: Optional[str] = None
    ) -> List[Dict]:
        """
        查询日志

        Args:
            trace_id: tencentyun@xxx 格式
            date: YYYY-MM-DD 格式（查询当天）
            sn: 设备ID（可选，学习机类推荐带上）
            service_type: 服务类型（可选，llm/助手/智能体/ai-server/智批改）

        Returns:
            list[dict]: 归一化日志记录 [{time, level, service, message, raw}]
        """
        # 1. 导航到白泽看板
        try:
            self.page.goto(self.url)
            self.page.wait_for_load_state('networkidle')
        except PlaywrightTimeoutError as e:
            raise NetworkError(
                "白泽看板加载超时，请检查网络或登录状态",
                original_error=e,
                url=self.url
            )

        # 2. 启动自检：验证页面关键元素存在（防止改版后静默失败）
        self._validate_page_structure()

        # 3. 填充筛选条件
        self._fill_date_range(date, date)  # 单日查询

        if service_type:
            self._select_service_type(service_type)

        self._fill_trace_id(trace_id)

        if sn:
            self._fill_device_id(sn)

        # 4. 触发查询
        self._click_query_button()
        time.sleep(3)  # 等待结果渲染

        # 5. 读取并归一化结果
        rows = self._parse_result_table(
            trace_id=trace_id,
            date_range=f"{date} ~ {date}"
        )
        return self._normalize_rows(rows)

    def _locate(self, element_key: str):
        """
        多选择器降级定位：按候选表顺序尝试，返回第一个命中的 locator。

        Args:
            element_key: SELECTORS 中的键名

        Returns:
            Playwright Locator（第一个 count > 0 的候选）

        Raises:
            ParseError: 所有候选选择器都未命中（页面可能已改版）
        """
        candidates = SELECTORS.get(element_key, [])
        for selector in candidates:
            try:
                locator = self.page.locator(selector)
                if locator.count() > 0:
                    return locator.first
            except Exception:
                continue  # 选择器语法错误或元素不存在，尝试下一个

        raise ParseError(
            f"白泽页面可能已改版：找不到「{element_key}」（尝试了 {len(candidates)} 个候选选择器）。"
            f"请检查 baize_selectors.py 或联系维护者 skwu3 更新选择器。",
            details={'element_key': element_key, 'tried_selectors': candidates}
        )

    def _validate_page_structure(self):
        """
        启动自检：验证白泽页面关键元素存在。
        缺失即判定为页面改版，明确报错而非静默失败。

        Raises:
            ParseError: 关键元素缺失
        """
        missing = []
        for element_key, human_name in CRITICAL_ELEMENTS:
            candidates = SELECTORS.get(element_key, [])
            found = any(
                self._safe_count(selector) > 0
                for selector in candidates
            )
            if not found:
                missing.append(human_name)

        if missing:
            raise ParseError(
                f"白泽页面可能已改版：缺失关键元素 [{', '.join(missing)}]。"
                f"请检查 baize_selectors.py 或联系维护者 skwu3 更新选择器。",
                details={'missing_elements': missing}
            )

    def _safe_count(self, selector: str) -> int:
        """安全获取选择器匹配数量（选择器无效时返回 0）"""
        try:
            return self.page.locator(selector).count()
        except Exception:
            return 0

    def _fill_date_range(self, start_date: str, end_date: str):
        """填充日期范围（YYYY-MM-DD格式）"""
        # 点击开始日期框
        start_input = self._locate('date_start_input')
        start_input.click()
        start_input.press('Control+A')
        start_input.type(start_date)
        start_input.press('Enter')

        # 焦点自动跳到结束日期
        end_input = self._locate('date_end_input')
        end_input.type(end_date)
        end_input.press('Enter')

    def _select_service_type(self, service_type: str):
        """选择服务类型下拉"""
        if service_type not in self.SERVICE_TYPES:
            raise ValueError(f"服务类型必须是: {self.SERVICE_TYPES}")

        # 点击下拉框展开
        self._locate('service_type_select').click()
        time.sleep(0.3)

        # 选择选项
        self.page.locator(f'.ant-select-item-option:has-text("{service_type}")').click()

    def _fill_trace_id(self, trace_id: str):
        """填充 traceID"""
        self._locate('trace_id_input').fill(trace_id)

    def _fill_device_id(self, sn: str):
        """填充设备ID（SN）"""
        self._locate('device_id_input').fill(sn)

    def _click_query_button(self):
        """点击查询按钮"""
        self._locate('query_button').click()

    def _parse_result_table(self, trace_id: str = None, date_range: str = None) -> List[List[str]]:
        """
        解析结果表格

        区分两种"空"：
        - 找到结果表格但无数据行 → NoLogsFoundError（真的无日志）
        - 找不到任何表格 → ParseError（页面结构可能变化）

        Args:
            trace_id: 用于异常上下文
            date_range: 用于异常上下文

        Returns:
            list[list[str]]: 原始行数据（每行22列）

        Raises:
            NoLogsFoundError: 查询成功但无匹配日志
            ParseError: 页面结构异常，找不到结果表格
        """
        # 找到行数最多的 table（避开日历组件）
        tables = self.page.locator('table').all()

        if not tables:
            raise ParseError(
                "白泽页面未找到任何结果表格，页面结构可能已改版或查询未正常执行。",
                details={'trace_id': trace_id, 'date_range': date_range}
            )

        max_rows = 0
        target_table = None

        for table in tables:
            row_count = table.locator('tbody tr').count()
            if row_count > max_rows:
                max_rows = row_count
                target_table = table

        # 找到表格但无数据行 → 真的无日志
        if not target_table or max_rows == 0:
            raise NoLogsFoundError(
                "在指定时间窗口内未查询到相关日志",
                trace_id=trace_id,
                date_range=date_range
            )

        # 遍历所有行
        rows = []
        column_mismatch = 0
        for i in range(max_rows):
            tr = target_table.locator('tbody tr').nth(i)
            cells = tr.locator('td').all_text_contents()

            if len(cells) == 22:  # 验证列数
                rows.append(cells)
            else:
                column_mismatch += 1

        # 所有行列数都不符 → 表格结构变化
        if not rows and column_mismatch > 0:
            raise ParseError(
                f"结果表格列数不符合预期（期望22列），共 {column_mismatch} 行异常，表结构可能已改版。",
                details={'expected_columns': 22, 'mismatch_rows': column_mismatch}
            )

        return rows

    def _normalize_rows(self, rows: List[List[str]]) -> List[Dict]:
        """
        将白泽表格行转换为归一化日志记录

        白泽 22 列映射：
        0  请求开始时间
        1  traceId
        2  用户ID
        3  设备ID(SN)
        4  log_detail
        5  response_body
        6  应用ID
        7  服务名称
        8  能力
        9  请求类型
        10 首帧标识
        11 智能体ID
        12 工作流ID
        13 请求URL
        14 状态码
        15 执行结果
        16 errorInfo
        17 请求耗时(ms)
        18 下载地址
        19 service_ip
        20 service_server
        21 description
        """
        normalized = []

        for row in rows:
            if len(row) != 22:
                continue

            # level 判定：状态码=1 且 执行结果=成功 → info
            level = 'info' if (row[14] == '1' and row[15] == '成功') else 'error'

            # message 拼接：log_detail + errorInfo + 请求URL
            message_parts = []
            if row[4]:
                message_parts.append(f"log_detail: {row[4]}")
            if row[16]:
                message_parts.append(f"errorInfo: {row[16]}")
            if row[13]:
                message_parts.append(f"url: {row[13]}")
            message = " | ".join(message_parts) if message_parts else "无详细日志"

            record = {
                'time': row[0],  # 请求开始时间（已是人读格式）
                'level': level,
                'service': row[7] or 'unknown',  # 服务名称
                'message': message,
                'raw': {
                    'traceId': row[1],
                    'userId': row[2],
                    'deviceId': row[3],
                    'log_detail': row[4],
                    'response_body': row[5],
                    'applicationId': row[6],
                    'capability': row[8],
                    'requestType': row[9],
                    'firstFrame': row[10],
                    'agentId': row[11],
                    'workflowId': row[12],
                    'requestUrl': row[13],
                    'statusCode': row[14],
                    'executionResult': row[15],
                    'errorInfo': row[16],
                    'duration': row[17],
                    'downloadUrl': row[18],
                    'serviceIp': row[19],
                    'serviceServer': row[20],
                    'description': row[21]
                }
            }
            normalized.append(record)

        return normalized


# ─────────────────────────────────────────────────────────────────────────
# 本脚本不独立运行。
#
# 它由 skill 通过 Playwright MCP 调用：MCP 用系统 Edge 的持久化 context 接管
# 用户【已手动登录】的白泽会话，把那个已登录的 `page` 对象传进来，例如：
#
#     querier = BaizeQuerier(page)          # page 由 skill/MCP 注入，已带登录态
#     logs = querier.query_logs(
#         trace_id="tencentyun@....",
#         date="2026-07-20",
#         sn="ABC1234567",                  # 可选
#         service_type="智批改",            # 可选
#     )
#     # logs = [{time, level, service, message, raw}, ...]
#
# 调用方负责捕获 NoLogsFoundError / ParseError / NetworkError（见 exceptions.py）。
#
# 不要在这里 `chromium.launch()` 起全新浏览器——那会开一个空登录态的新窗口，
# 与 skill「复用已登录会话、SSO 不代劳」的设计冲突，也用不上系统 Edge。
# 独立调试请由外部用 launch_persistent_context(channel="msedge", user_data_dir=...)
# 拿到已登录 page 后再构造 BaizeQuerier(page)。
# ─────────────────────────────────────────────────────────────────────────

        browser.close()
