"""
TPD 问题数据提取脚本

一次性从 TPD 获取所有后续步骤需要的数据：
- 技术线索：traceId + SN + 问题发生时间 + 附件清单
- 工单流转：角色 + 状态 + 时间节点 + 备注历史
"""

import os
import re
import requests
import time
from datetime import datetime
from typing import Dict, List, Optional, Tuple

from .exceptions import NetworkError


class TPDExtractor:
    # traceId 白名单正则（标准UUID格式）
    TRACE_ID_PATTERN = r'tencentyun@[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'

    # SN 正则（设备序列号）
    SN_PATTERN = r'设备号[:：]?\s*([A-Z0-9]{10,})'

    def __init__(self, token: str, base_url: Optional[str] = None):
        """
        Args:
            token: localStorage['Access-Token'] 的值
            base_url: TPD 服务器地址（可选，默认从环境变量 TPD_BASE_URL 读取）
        """
        self.token = token
        self.base_url = base_url or os.getenv('TPD_BASE_URL', 'https://tpd.example.com')
        self.headers = {
            'token': token,
            'x-requested-with': 'XMLHttpRequest'
        }

    def extract_all(self, issue_id: str) -> Dict:
        """
        一次性提取所有数据

        Args:
            issue_id: TPD 问题编号

        Returns:
            dict: {
                'trace_ids': ['tencentyun@...'],
                'sn': 'ABC1234567' | None,
                'issue_time': '2026-07-20 15:30:00',
                'time_source': 'description' | 'remark' | 'tpd_field',
                'attachments': [{fileName, source, ...}],
                'workflow': {
                    'creator': '丁家明',
                    'operationUser': '张富强',
                    'status': '进行中',
                    ...
                },
                'raw': {
                    'info_data': {...},  # TPD 问题详情原始数据
                    'remarks': [...]     # 备注列表原始数据
                }
            }
        """
        # 1. 获取问题详情
        info_data = self._fetch_issue_info(issue_id)

        # 2. 获取备注列表
        remarks = self._fetch_remarks(issue_id)

        # 3. 三源扫描提取技术线索
        all_text = self._merge_three_sources(info_data, remarks)
        trace_ids = self._extract_trace_ids(all_text)
        sn = self._extract_sn(all_text)

        # 4. 提取时间（三时间源优先级）
        issue_time, time_source = self._extract_issue_time(
            info_data.get('description', ''),
            remarks,
            info_data
        )

        # 5. 提取附件
        attachments = self._extract_attachments(info_data, remarks)

        # 6. 提取工单流转信息
        workflow = self._extract_workflow(info_data, remarks)

        return {
            'trace_ids': trace_ids,
            'sn': sn,
            'issue_time': issue_time,
            'time_source': time_source,
            'attachments': attachments,
            'workflow': workflow,
            'raw': {
                'info_data': info_data,
                'remarks': remarks
            }
        }

    def _fetch_issue_info(self, issue_id: str) -> Dict:
        """获取问题详情（带重试）"""
        url = f"{self.base_url}/ppm/onlineIssues/info/{issue_id}"
        return self._fetch_with_retry(url, max_retries=3)

    def _fetch_remarks(self, issue_id: str) -> List[Dict]:
        """获取备注列表（带重试）"""
        url = f"{self.base_url}/ppm/common/remark/list"
        params = {'recordKey': issue_id, 'tableName': 'OnlineIssue'}
        return self._fetch_with_retry(url, params=params, max_retries=3)

    def _fetch_with_retry(self, url: str, params: Optional[Dict] = None, max_retries: int = 3) -> Dict:
        """
        带重试的 HTTP 请求

        Args:
            url: 请求地址
            params: 查询参数
            max_retries: 最大重试次数

        Returns:
            响应 JSON 的 data 字段

        Raises:
            NetworkError: 重试耗尽后仍失败
        """
        last_error = None

        for attempt in range(max_retries):
            try:
                resp = requests.get(url, params=params, headers=self.headers, timeout=10)
                resp.raise_for_status()
                return resp.json()['data']
            except requests.exceptions.RequestException as e:
                last_error = e
                if attempt < max_retries - 1:
                    time.sleep(1 * (attempt + 1))  # 递增延迟：1s, 2s, 3s
                continue

        # 重试耗尽
        raise NetworkError(
            f"网络请求失败，已重试 {max_retries} 次",
            original_error=last_error,
            url=url
        )

    def _merge_three_sources(self, info_data: Dict, remarks: List[Dict]) -> str:
        """
        三源合并：
        1. info.data.description（工单描述正文）
        2. info.data.remark（主表remark字段）
        3. remark/list 接口（备注列表）
        """
        texts = [
            info_data.get('description', ''),
            info_data.get('remark', ''),
            '\n'.join([r.get('remark', '') for r in remarks])
        ]
        return '\n'.join(texts)

    def _extract_trace_ids(self, text: str) -> List[str]:
        """提取 traceId（白名单正则，去重）"""
        matches = re.findall(self.TRACE_ID_PATTERN, text, re.IGNORECASE)
        return list(set(matches))  # 去重

    def _extract_sn(self, text: str) -> Optional[str]:
        """提取 SN（设备序列号）"""
        match = re.search(self.SN_PATTERN, text)
        return match.group(1) if match else None

    def _extract_issue_time(
        self,
        description: str,
        remarks: List[Dict],
        info_data: Dict
    ) -> Tuple[Optional[str], str]:
        """
        三时间源优先级提取：
        1. 描述正文中的明确时间
        2. 备注中的时间
        3. TPD 字段（兜底）

        Returns:
            (时间字符串, 来源标识)
        """
        # 优先级1：描述正文
        desc_pattern = r'(?:故障|问题出现|发生)时间[：:]\s*(\d{4}[-年]\d{1,2}[-月]\d{1,2}[日]?\s*\d{1,2}[:：]\d{1,2})'
        desc_match = re.search(desc_pattern, description)
        if desc_match:
            time_str = self._normalize_time_format(desc_match.group(1))
            return time_str, 'description'

        # 优先级2：备注中的时间
        remark_text = '\n'.join([r.get('remark', '') for r in remarks])
        remark_pattern = r'\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}'
        remark_match = re.search(remark_pattern, remark_text)
        if remark_match:
            return remark_match.group(0), 'remark'

        # 优先级3：TPD字段（兜底）
        tpd_time = info_data.get('issueTime') or info_data.get('createTime')
        if tpd_time:
            return tpd_time, 'tpd_field'

        return None, None

    def _normalize_time_format(self, time_str: str) -> str:
        """
        归一化时间格式：2026年7月16日15:30 → 2026-07-16 15:30:00
        """
        time_str = time_str.replace('年', '-').replace('月', '-').replace('日', ' ')
        time_str = time_str.replace('：', ':')

        # 补齐秒数
        if len(time_str.split(':')) == 2:
            time_str += ':00'

        return time_str

    def _extract_attachments(
        self,
        info_data: Dict,
        remarks: List[Dict]
    ) -> List[Dict]:
        """
        提取附件清单（问题附件 + 备注附件）
        只记录文件名，不下载内容
        """
        attachments = []

        # 问题信息附件
        for att in info_data.get('attachmentList', []):
            attachments.append({
                'fileName': att.get('fileName'),
                'saveFileName': att.get('saveFileName'),
                'downloadUrl': att.get('downloadUrl'),
                'fileSize': att.get('fileSize'),
                'source': 'issue',
                'createTime': att.get('createTime')
            })

        # 备注附件
        for remark in remarks:
            for att in remark.get('attachmentList', []):
                attachments.append({
                    'fileName': att.get('fileName'),
                    'saveFileName': att.get('saveFileName'),
                    'downloadUrl': att.get('downloadUrl'),
                    'fileSize': att.get('fileSize'),
                    'source': 'remark',
                    'createTime': att.get('createTime')
                })

        return attachments

    def _extract_workflow(
        self,
        info_data: Dict,
        remarks: List[Dict]
    ) -> Dict:
        """提取工单流转信息"""
        return {
            # 角色
            'creator': info_data.get('creatorName'),
            'operationUser': info_data.get('operationUserName'),
            'tester': info_data.get('testerName'),
            'feedbackUser': info_data.get('feedbackUser'),

            # 状态
            'status': self._parse_status(info_data.get('status')),
            'issuesLevel': info_data.get('issuesLevel'),  # P1/P2/P3/P4
            'priority': info_data.get('priority'),

            # 时间节点
            'createTime': info_data.get('createTime'),
            'devReceiveTime': info_data.get('devReceiveTime'),
            'acceptTime': info_data.get('acceptTime'),
            'testClosedTime': info_data.get('testClosedTime'),
            'completeTime': info_data.get('completeTime'),

            # 备注统计
            'remarks_count': len(remarks),
            'last_remark_time': remarks[-1].get('createTime') if remarks else None,
            'last_remark_author': remarks[-1].get('creatorName') if remarks else None
        }

    def _parse_status(self, status_code: int) -> str:
        """状态码映射"""
        status_map = {
            0: '进行中',
            1: '已完成',
            2: '已关闭',
            # 根据实际 TPD 定义补充
        }
        return status_map.get(status_code, f'未知状态({status_code})')


# ─────────────────────────────────────────────────────────────────────────
# 本脚本不独立运行。
#
# 它由 skill 调用：token 从用户【已手动登录】的 TPD 浏览器会话里取出
# （通过 Playwright MCP 的 browser_evaluate 读 access_token），再传进来：
#
#     extractor = TPDExtractor(token)       # token 由 skill 从已登录会话注入
#     result = extractor.extract_all("51408")
#     # result = {trace_ids, sn, issue_time, time_source, ...}
#
# 不要在这里硬编码占位 token 独立跑——拿不到真实登录态就只会 401。
# 「SSO 不代劳」：登录由用户手动完成，脚本只复用已登录会话的凭证。
# ─────────────────────────────────────────────────────────────────────────
    print(f"当前处理人: {result['workflow']['operationUser']}")
    print(f"附件数量: {len(result['attachments'])}")
