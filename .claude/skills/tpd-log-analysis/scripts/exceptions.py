"""
自定义异常类

用于区分不同类型的错误，支持更精确的错误处理和降级策略。
"""


class TPDLogAnalysisError(Exception):
    """基础异常类"""
    pass


class NoLogsFoundError(TPDLogAnalysisError):
    """真的查不到日志（检索成功但结果为空）"""
    def __init__(self, message="在指定时间窗口内未查询到相关日志", trace_id=None, date_range=None):
        self.trace_id = trace_id
        self.date_range = date_range
        super().__init__(message)


class ParseError(TPDLogAnalysisError):
    """页面结构变化导致解析失败"""
    def __init__(self, message="页面结构可能已改版，解析失败", details=None):
        self.details = details
        super().__init__(message)


class NetworkError(TPDLogAnalysisError):
    """网络异常（连接失败、超时等）"""
    def __init__(self, message="网络请求失败", original_error=None, url=None):
        self.original_error = original_error
        self.url = url
        super().__init__(message)


class ValidationError(TPDLogAnalysisError):
    """数据校验失败（如 traceId 格式不符合白名单）"""
    def __init__(self, message="数据校验失败", field=None, value=None):
        self.field = field
        self.value = value
        super().__init__(message)
