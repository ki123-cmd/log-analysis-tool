"use strict";

const PREFIXED_TRACE_RE =
  /(?<![0-9A-Za-z])tencentyun@[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?![0-9A-Za-z])/g;
const BARE_TRACE_RE =
  /(?<![0-9A-Za-z])[0-9a-z]{8}-[0-9a-z]{4}-[0-9a-z]{4}-[0-9a-z]{4}-[0-9a-z]{12}(?![0-9A-Za-z])/g;
const TRACE_LABEL_RE = /trace[\s_-]*id|全链路/i;

function parseAccessToken(raw) {
  if (!raw) return null;
  let parsed = raw;
  try {
    parsed = JSON.parse(raw);
  } catch {
    // Plain-string tokens are valid.
  }
  if (typeof parsed === "string") return parsed || null;
  if (!parsed || typeof parsed !== "object") return null;
  return parsed.token ?? parsed.access_token ?? parsed.value ?? null;
}

function traceContext(text, index, length) {
  const start = Math.max(0, index - 80);
  const end = Math.min(text.length, index + length + 80);
  return text.slice(start, end).replace(/\s+/g, " ").trim();
}

function extractTraceCandidates(sources) {
  const ordered = new Map();

  for (const source of sources) {
    const text = typeof source.text === "string" ? source.text : "";
    const hits = [];

    for (const match of text.matchAll(PREFIXED_TRACE_RE)) {
      hits.push({
        value: match[0],
        index: match.index,
        format: "prefixed",
        confidence: "high",
      });
    }

    for (const match of text.matchAll(BARE_TRACE_RE)) {
      const index = match.index;
      const before = text.slice(Math.max(0, index - "tencentyun@".length), index);
      if (before === "tencentyun@") continue;
      const context = traceContext(text, index, match[0].length);
      hits.push({
        value: match[0],
        index,
        format: "bare",
        confidence: TRACE_LABEL_RE.test(context) ? "high" : "candidate",
      });
    }

    hits.sort((left, right) => left.index - right.index);
    for (const hit of hits) {
      const evidence = {
        source: source.name,
        index: hit.index,
        context: traceContext(text, hit.index, hit.value.length),
      };
      const existing = ordered.get(hit.value);
      if (existing) {
        existing.evidence.push(evidence);
        if (hit.confidence === "high") existing.confidence = "high";
      } else {
        ordered.set(hit.value, {
          value: hit.value,
          format: hit.format,
          confidence: hit.confidence,
          evidence: [evidence],
        });
      }
    }
  }

  return [...ordered.values()];
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

function validDateParts(year, month, day, hour, minute, second) {
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date.getUTCHours() === hour &&
    date.getUTCMinutes() === minute &&
    date.getUTCSeconds() === second
  );
}

function parseLabeledTimes(text, fallbackYear) {
  // 时刻部分整体可选：工单常写"故障时间：2026-07-13"这类纯日期，
  // 缺时刻时按当日处理（单日查询本就只需要日期），不因缺 HH:mm 而漏掉候选。
  const pattern =
    /(故障时间|问题出现时间|发生时间|复现时间|操作时间)\s*[：:]\s*((?:(\d{4})[年/-])?(\d{1,2})[月/-](\d{1,2})日?(?:\s*(\d{1,2})[:：](\d{1,2})(?:[:：](\d{1,2}))?)?)/g;
  const results = [];
  for (const match of text.matchAll(pattern)) {
    const explicitYear = match[3] ? Number(match[3]) : null;
    const year = explicitYear ?? fallbackYear;
    if (!year) continue;
    const month = Number(match[4]);
    const day = Number(match[5]);
    const hasTime = match[6] !== undefined;
    const hour = hasTime ? Number(match[6]) : 0;
    const minute = hasTime ? Number(match[7]) : 0;
    const second = match[8] ? Number(match[8]) : 0;
    if (!validDateParts(year, month, day, hour, minute, second)) continue;
    const value = hasTime
      ? `${year}-${pad2(month)}-${pad2(day)} ${pad2(hour)}:${pad2(minute)}:${pad2(second)}`
      : `${year}-${pad2(month)}-${pad2(day)}`;
    results.push({
      label: match[1],
      value,
      originalText: match[0],
      index: match.index,
      precision: !hasTime ? "day" : match[8] ? "second" : "minute",
      yearInferred: explicitYear === null,
    });
  }
  return results;
}

function extractTimeCandidates(sources, traceCandidates, structuredIssueTime, issueCreatedAt) {
  const createdYearMatch =
    typeof issueCreatedAt === "string" ? issueCreatedAt.match(/^(\d{4})/) : null;
  const fallbackYear = createdYearMatch ? Number(createdYearMatch[1]) : null;
  const candidates = [];

  for (const source of sources) {
    const text = typeof source.text === "string" ? source.text : "";
    for (const time of parseLabeledTimes(text, fallbackYear)) {
      const associatedTraceIds = traceCandidates
        .filter((candidate) =>
          candidate.evidence.some(
            (evidence) =>
              evidence.source === source.name &&
              Math.abs(evidence.index - time.index) <= 500,
          ),
        )
        .map((candidate) => candidate.value);
      candidates.push({
        ...time,
        source: source.name,
        priority: source.name === "description" ? 1 : 2,
        associatedTraceIds,
      });
    }
  }

  if (typeof structuredIssueTime === "string" && structuredIssueTime.trim()) {
    candidates.push({
      label: "TPD问题发生时间",
      value: structuredIssueTime.trim(),
      originalText: structuredIssueTime.trim(),
      source: "tpd_field",
      priority: 3,
      precision: "unknown",
      yearInferred: false,
      associatedTraceIds: [],
    });
  }

  return candidates.sort((left, right) => left.priority - right.priority);
}

function buildQueryPlan(traceCandidates, timeCandidates) {
  const traces = traceCandidates
    .filter((candidate) => candidate.confidence === "high")
    .map((candidate) => candidate.value);
  if (!traces.length) {
    return { status: "no_trace", pairs: [], fallbackPairs: [], matrix: [] };
  }

  const byDate = new Map();
  for (const candidate of timeCandidates) {
    const match = String(candidate.value ?? "").match(/^(\d{4}-\d{2}-\d{2})/);
    if (!match) continue;
    const date = match[1];
    const existing = byDate.get(date) ?? {
      date,
      priority: Number(candidate.priority) || 99,
      sources: [],
      associatedTraceIds: new Set(),
    };
    existing.priority = Math.min(existing.priority, Number(candidate.priority) || 99);
    if (candidate.source && !existing.sources.includes(candidate.source)) {
      existing.sources.push(candidate.source);
    }
    for (const traceId of candidate.associatedTraceIds ?? []) {
      if (traces.includes(traceId)) existing.associatedTraceIds.add(traceId);
    }
    byDate.set(date, existing);
  }

  const dates = [...byDate.values()].sort(
    (left, right) => left.priority - right.priority || left.date.localeCompare(right.date),
  );
  const asCandidate = (item, association) => ({
    date: item.date,
    priority: item.priority,
    sources: item.sources,
    association,
  });
  const candidatesFor = (traceId) => {
    const explicit = dates.filter((item) => item.associatedTraceIds.has(traceId));
    return (explicit.length ? explicit : dates).map((item) =>
      asCandidate(item, explicit.length ? "explicit" : "unscoped"),
    );
  };
  const matrix = traces.map((traceId) => ({
    traceId,
    candidateDates: candidatesFor(traceId),
  }));

  if (!dates.length) {
    return {
      status: "needs_date",
      reason: "高可信 traceId 缺少可查询日期",
      pairs: [],
      fallbackPairs: [],
      matrix,
    };
  }

  if (traces.length === 1) {
    const candidates = matrix[0].candidateDates;
    return {
      status: "ready",
      reason: candidates.length > 1 ? "先查最高优先级日期；仅在 no_logs 后查候选日期" : "",
      pairs: [{ traceId: traces[0], date: candidates[0].date }],
      fallbackPairs: candidates.slice(1).map((item) => ({
        traceId: traces[0],
        date: item.date,
        onlyAfter: "no_logs",
      })),
      matrix,
    };
  }

  if (dates.length === 1) {
    return {
      status: "ready",
      pairs: traces.map((traceId) => ({ traceId, date: dates[0].date })),
      fallbackPairs: [],
      matrix,
    };
  }

  const explicitOneToOne = matrix.every(
    (row) =>
      row.candidateDates.length === 1 &&
      row.candidateDates[0].association === "explicit",
  );
  if (explicitOneToOne) {
    return {
      status: "ready",
      pairs: matrix.map((row) => ({
        traceId: row.traceId,
        date: row.candidateDates[0].date,
      })),
      fallbackPairs: [],
      matrix,
    };
  }

  return {
    status: "needs_confirmation",
    reason: "多个 traceId 与多个日期的对应关系不明确，禁止执行全组合查询",
    pairs: [],
    fallbackPairs: [],
    matrix,
  };
}

function extractAttachments(infoData, remarks) {
  const attachments = [];
  const append = (items, source) => {
    if (!Array.isArray(items)) return;
    for (const item of items) {
      attachments.push({
        fileName: item?.fileName ?? "",
        saveFileName: item?.saveFileName ?? "",
        fileSize: item?.fileSize ?? null,
        downloadUrl: item?.downloadUrl ?? "",
        createTime: item?.createTime ?? "",
        source,
      });
    }
  };
  append(infoData?.attachmentList, "issue");
  remarks.forEach((remark, index) =>
    append(remark?.attachmentList, `remark_list:${index}`),
  );
  return attachments;
}

function formatTimestamp(value, unit) {
  if (!Number.isFinite(value)) throw new TypeError("timestamp must be finite");
  if (unit !== "seconds" && unit !== "milliseconds") {
    throw new TypeError("unit must be seconds or milliseconds");
  }
  const milliseconds = unit === "seconds" ? value * 1000 : value;
  const date = new Date(milliseconds);
  if (Number.isNaN(date.getTime())) throw new RangeError("invalid timestamp");
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    fractionalSecondDigits: 3,
    hourCycle: "h23",
  }).formatToParts(date);
  const byType = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${byType.year}-${byType.month}-${byType.day} ${byType.hour}:${byType.minute}:${byType.second}.${byType.fractionalSecond}`;
}

// 自包含：序列化后会作为 __NORMALIZE_BAIZE_RECORD__ 的同级依赖注入浏览器，
// 因此不依赖任何模块级共享变量（正则、递归子函数都内联在函数体内）。
function redactAccessToken(logDetail) {
  if (typeof logDetail !== "string" || !logDetail) return logDetail;
  const jwtPattern = /\beyJ[\w-]+\.[\w-]+\.[\w-]*\b/g;
  return logDetail.replace(jwtPattern, "[REDACTED_JWT]");
}

// 同上：自包含，stripOcrCoordsDeep 内联为嵌套函数而非模块级共享函数。
function stripOcrCoords(responseBody) {
  if (typeof responseBody !== "string" || !responseBody) return responseBody;
  let parsed;
  try {
    parsed = JSON.parse(responseBody);
  } catch {
    // 非 JSON 内容原样返回，不因精简逻辑而报错或丢数据。
    return responseBody;
  }
  const stripDeep = (value) => {
    if (Array.isArray(value)) return value.map(stripDeep);
    if (value && typeof value === "object") {
      const out = {};
      for (const [key, val] of Object.entries(value)) {
        if (key === "coord" || key === "coords_center") continue;
        out[key] = stripDeep(val);
      }
      return out;
    }
    return value;
  };
  return JSON.stringify(stripDeep(parsed));
}

function normalizeBaizeRecord(raw, page, row) {
  const lowerKeys = new Map(
    Object.keys(raw).map((key) => [key.trim().toLowerCase(), key]),
  );
  const promoted = new Set();
  const pick = (...names) => {
    for (const name of names) {
      const actual = lowerKeys.get(name.toLowerCase());
      if (actual !== undefined) {
        promoted.add(actual);
        return raw[actual] ?? "";
      }
    }
    return "";
  };
  const statusCode = String(pick("状态码"));
  const executionResult = String(pick("执行结果"));
  const record = {
    time: String(pick("请求开始时间")),
    level:
      statusCode === "1" && executionResult === "成功" ? "info" : "error",
    service: String(pick("服务名称") || "unknown"),
    logDetail: String(pick("log_detail")),
    responseBody: String(pick("response_body")),
    errorInfo: String(pick("errorInfo")),
    requestUrl: String(pick("请求URL")),
    traceId: String(pick("traceId", "traceID")),
    statusCode,
    executionResult,
    durationMs: String(pick("请求耗时(ms)")),
    source: { page, row },
  };
  // raw 只保留未提升到顶层的页面独有字段：log_detail / response_body / errorInfo 等
  // 大字段已在顶层，若在 raw 内重复，回显进上下文时同一内容会被序列化两遍。
  record.raw = Object.fromEntries(
    Object.keys(raw)
      .filter(
        (key) =>
          !promoted.has(key) &&
          raw[key] !== "" &&
          raw[key] !== null &&
          raw[key] !== undefined,
      )
      .map((key) => [key, raw[key]]),
  );
  return record;
}

function tpdEvaluateMain(dependencies) {
  const parseToken =
    dependencies?.parseAccessToken ?? __PARSE_ACCESS_TOKEN__;
  const traceExtractor =
    dependencies?.extractTraceCandidates ?? __EXTRACT_TRACE_CANDIDATES__;
  const timeExtractor =
    dependencies?.extractTimeCandidates ?? __EXTRACT_TIME_CANDIDATES__;
  const queryPlanBuilder =
    dependencies?.buildQueryPlan ?? __BUILD_QUERY_PLAN__;
  const attachmentExtractor =
    dependencies?.extractAttachments ?? __EXTRACT_ATTACHMENTS__;

  return (async () => {
    const issueId = new URL(location.href).searchParams.get("id");
    if (!issueId) return { status: "parse_error", error: "详情页缺少 id 参数" };

    const token = parseToken(localStorage.getItem("Access-Token"));
    if (!token) return { status: "auth_required", error: "Access-Token 不可用" };

    const headers = {
      token,
      "x-requested-with": "XMLHttpRequest",
    };
    const getJson = async (url) => {
      let response;
      try {
        response = await fetch(url, { credentials: "include", headers });
      } catch (error) {
        return { ok: false, status: "api_error", error: String(error) };
      }
      if (response.status === 401 || response.status === 403) {
        return { ok: false, status: "auth_required", error: `HTTP ${response.status}` };
      }
      if (!response.ok) {
        return { ok: false, status: "api_error", error: `HTTP ${response.status}` };
      }
      try {
        const payload = await response.json();
        return { ok: true, data: payload?.data };
      } catch (error) {
        return { ok: false, status: "parse_error", error: String(error) };
      }
    };

    const infoResult = await getJson(`/ppm/onlineIssues/info/${encodeURIComponent(issueId)}`);
    if (!infoResult.ok) return infoResult;
    const remarkResult = await getJson(
      `/ppm/common/remark/list?recordKey=${encodeURIComponent(issueId)}&tableName=OnlineIssue`,
    );
    if (!remarkResult.ok) return remarkResult;

    const infoData =
      infoResult.data && typeof infoResult.data === "object" ? infoResult.data : {};
    const remarks = Array.isArray(remarkResult.data) ? remarkResult.data : [];
    const warnings = [];
    if (!Array.isArray(remarkResult.data)) warnings.push("备注接口 data 不是数组，已按空列表处理");

    const sources = [
      { name: "description", text: infoData.description ?? "" },
      { name: "main_remark", text: infoData.remark ?? "" },
      ...remarks.map((remark, index) => ({
        name: `remark_list:${index}`,
        text: remark?.remark ?? "",
      })),
    ];
    const traceCandidates = traceExtractor(sources);
    const timeCandidates = timeExtractor(
      sources,
      traceCandidates,
      infoData.issueTime ?? "",
      infoData.createTime ?? "",
    );
    const queryPlan = queryPlanBuilder(traceCandidates, timeCandidates);

    return {
      status: "success",
      issueId,
      issueNumber:
        infoData.onlineIssuesCode ??
        infoData.onlineIssueNo ??
        infoData.issueNo ??
        infoData.code ??
        "",
      title: infoData.title ?? "",
      traceCandidates,
      timeCandidates,
      queryPlan,
      attachments: attachmentExtractor(infoData, remarks),
      workflow: {
        creator: infoData.creatorName ?? "",
        operationUser: infoData.operationUserName ?? "",
        tester: infoData.testerName ?? "",
        feedbackUser: infoData.feedbackUserName ?? infoData.feedbackUser ?? "",
        thirdProjectResponser:
          infoData.thirdProjectResponserName ?? infoData.thirdProjectResponser ?? "",
        statusCode: infoData.status ?? null,
        statusText: infoData.statusName ?? "",
        issuesLevel: infoData.issuesLevel ?? "",
        priority: infoData.priority ?? "",
        createTime: infoData.createTime ?? "",
        devReceiveTime: infoData.devReceiveTime ?? "",
        acceptTime: infoData.acceptTime ?? "",
        testClosedTime: infoData.testClosedTime ?? "",
        completeTime: infoData.completeTime ?? "",
      },
      // 分析与流转步骤需要的原文正文，分来源保留；不回传整份 infoData，
      // 避免把已在 traceCandidates/timeCandidates/workflow 里提取过的结构化
      // 字段再原样重复一遍（这是最占体积的冗余来源）。
      texts: {
        description: infoData.description ?? "",
        mainRemark: infoData.remark ?? "",
        remarkList: remarks.map((remark) => ({
          creatorName: remark?.creatorName ?? "",
          createTime: remark?.createTime ?? "",
          text: remark?.remark ?? "",
        })),
      },
      warnings,
    };
  })();
}

function baizeEvaluateMain(dependencies) {
  const normalize =
    dependencies?.normalizeBaizeRecord ?? __NORMALIZE_BAIZE_RECORD__;
  const href = String(location.href);
  if (/login|sso/i.test(href)) {
    return { status: "auth_required", records: [], pagination: null };
  }

  const tables = [...document.querySelectorAll("table")];
  const tableInfo = tables.map((table) => ({
    table,
    headers: [...table.querySelectorAll("th")].map((cell) =>
      cell.textContent.trim(),
    ),
    rows: [...table.querySelectorAll("tbody tr")],
  }));
  const headerInfo = tableInfo.find(
    (item) =>
      item.headers.includes("请求开始时间") &&
      item.headers.some((value) => /^traceid$/i.test(value)) &&
      item.headers.includes("服务名称"),
  );

  const bodyText = document.body?.innerText ?? "";
  if (!headerInfo) {
    if (/\bNo Data\b/i.test(bodyText)) {
      return {
        status: "no_logs",
        records: [],
        pagination: { total: 0, currentPage: 1, pageCount: 1, complete: true },
      };
    }
    return {
      status: "query_error",
      error: "找不到包含关键表头的白泽结果表",
      records: [],
      pagination: null,
    };
  }

  const headers = headerInfo.headers;
  const bodyInfo = tableInfo.find((item) =>
    item.rows.some((row) => row.querySelectorAll("td").length === headers.length),
  );
  if (!bodyInfo) {
    if (/\bNo Data\b/i.test(bodyText)) {
      return {
        status: "no_logs",
        records: [],
        pagination: { total: 0, currentPage: 1, pageCount: 1, complete: true },
      };
    }
    return {
      status: "query_error",
      error: "结果表存在但数据列无法与表头对应",
      records: [],
      pagination: null,
    };
  }

  const activePage = Number(
    document.querySelector(".ant-pagination-item-active")?.textContent?.trim() || 1,
  );
  const pageNumbers = [
    ...document.querySelectorAll(".ant-pagination-item"),
  ]
    .map((item) => Number(item.textContent.trim()))
    .filter(Number.isFinite);
  const pageCount = pageNumbers.length ? Math.max(...pageNumbers) : activePage;
  const totalMatch = bodyText.match(/共\s*(\d+)\s*条/);
  const total = totalMatch ? Number(totalMatch[1]) : null;

  const records = [];
  let rowNumber = 0;
  for (const row of bodyInfo.rows) {
    const cells = [...row.querySelectorAll("td")].map((cell) =>
      cell.textContent.trim(),
    );
    if (cells.length !== headers.length) continue;
    rowNumber += 1;
    const raw = Object.fromEntries(headers.map((header, index) => [header, cells[index]]));
    records.push(normalize(raw, activePage, rowNumber));
  }

  return {
    status: records.length ? "success" : "no_logs",
    records,
    pagination: {
      total: total ?? records.length,
      currentPage: activePage,
      pageCount,
      complete: activePage >= pageCount,
    },
  };
}

// Shared dependency block for the TPD extractor: all helper consts that
// tpdEvaluateMain closes over. Single one-shot builder below reuses it so the
// declarations live in exactly one place.
function buildTpdConsts() {
  return `const __PARSE_ACCESS_TOKEN__ = ${parseAccessToken.toString()};
    const __EXTRACT_TRACE_CANDIDATES__ = ${extractTraceCandidates.toString()};
    const __EXTRACT_TIME_CANDIDATES__ = ${extractTimeCandidates.toString()};
    const __BUILD_QUERY_PLAN__ = ${buildQueryPlan.toString()};
    const __EXTRACT_ATTACHMENTS__ = ${extractAttachments.toString()};
    const pad2 = ${pad2.toString()};
    const validDateParts = ${validDateParts.toString()};
    const parseLabeledTimes = ${parseLabeledTimes.toString()};
    const traceContext = ${traceContext.toString()};
    const PREFIXED_TRACE_RE = ${PREFIXED_TRACE_RE.toString()};
    const BARE_TRACE_RE = ${BARE_TRACE_RE.toString()};
    const TRACE_LABEL_RE = ${TRACE_LABEL_RE.toString()};`;
}

function buildTpdEvaluateSource() {
  return `async () => {
    ${buildTpdConsts()}
    return (${tpdEvaluateMain.toString()})();
  }`;
}

function buildBaizeEvaluateSource() {
  return `() => {
    const __NORMALIZE_BAIZE_RECORD__ = ${normalizeBaizeRecord.toString()};
    return (${baizeEvaluateMain.toString()})();
  }`;
}

// API alias → UI display-name mapping used by normalizeBaizeRecord
const BAIZE_API_FIELD_MAP = {
  start_time: "请求开始时间",
  traceId: "traceId",
  scene_userId: "用户ID",
  scene_deviceId: "设备ID",
  data_request_body_fieldN: "log_detail",
  data_response_body_fieldN: "response_body",
  scene_appId: "应用ID",
  log_type: "服务名称",
  payload_ability: "能力",
  type: "请求类型",
  isFirst: "首帧标识",
  payload_agentId: "智能体ID",
  wordflowId: "工作流ID",
  payload_requestUrl: "请求URL",
  payload_success: "状态码",
  success_state: "执行结果",
  payload_ext_error_info: "errorInfo",
  payload_spanTime: "请求耗时(ms)",
  payload_attachment_url: "下载地址",
  service_ip: "service_ip",
  service_server: "service_server",
  description: "description",
};

const BAIZE_VIEW_ID = "fb796d9c69e4434a98f1e8a6ee303c1b";
const BAIZE_COLS = Object.keys(BAIZE_API_FIELD_MAP);

/**
 * Emitted as an async function accepting { traceId, date, endDate?, pageSize? }.
 * Calls the Baize /api/v1/shares/execute endpoint directly, handles pagination,
 * and returns the same shape as baizeEvaluateMain.
 */
function baizeApiEvaluateMain(dependencies) {
  const normalize =
    dependencies?.normalizeBaizeRecord ?? __NORMALIZE_BAIZE_RECORD__;
  const fieldMap =
    dependencies?.fieldMap ?? __BAIZE_API_FIELD_MAP__;
  const viewId =
    dependencies?.viewId ?? __BAIZE_VIEW_ID__;
  const colAliases =
    dependencies?.colAliases ?? __BAIZE_COLS__;
  const resultStore = new Map();
  let resultSequence = 0;
  const defaultChunkChars = 40000;
  const maxChunkChars = 100000;

  const summarize = (records) => {
    const byLevel = new Map();
    const byService = new Map();
    let serializedChars = 0;
    for (const record of records) {
      byLevel.set(record.level, (byLevel.get(record.level) ?? 0) + 1);
      byService.set(record.service, (byService.get(record.service) ?? 0) + 1);
      serializedChars += JSON.stringify(record).length;
    }
    return {
      cachedRecords: records.length,
      serializedChars,
      byLevel: Object.fromEntries(byLevel),
      byService: Object.fromEntries(byService),
    };
  };

  const cacheResult = (status, records, pagination, error) => {
    const queryId = `baize-${++resultSequence}`;
    if (resultStore.size >= 10) resultStore.delete(resultStore.keys().next().value);
    resultStore.set(queryId, { records, status, pagination });
    return {
      status,
      ...(error ? { error } : {}),
      queryId,
      summary: summarize(records),
      pagination,
      chunking: {
        cursor: 0,
        complete: records.length === 0,
        defaultMaxChars: defaultChunkChars,
      },
    };
  };

  const queryLogs = async (params) => {
    const { traceId, date, endDate, pageSize = 1000 } = params || {};
    if (!traceId || !date) {
      return { status: "query_error", error: "traceId and date are required", records: [], pagination: null };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || (endDate && endDate !== date)) {
      return { status: "query_error", error: "single-day query requires date=endDate in YYYY-MM-DD", pagination: null };
    }
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 1000) {
      return { status: "query_error", error: "pageSize must be an integer between 1 and 1000", pagination: null };
    }

    const entries = performance.getEntriesByType("resource")
      .map((e) => e.name)
      .filter((n) => n.includes("/api/v1/shares/execute?executeToken="));
    if (!entries.length) {
      return { status: "auth_required", error: "executeToken not found; navigate to Baize dashboard first", records: [], pagination: null };
    }
    const token = new URL(entries[entries.length - 1]).searchParams.get("executeToken");

    const buildBody = (pageNo) => ({
      viewId,
      aggregators: [], individualAggregators: [], groups: [], filters: [],
      orders: [{ column: ["start_time"], operator: "DESC" }],
      pageInfo: { countTotal: true, pageNo, pageSize },
      functionColumns: [{ alias: "file_name", snippet: "arrayElement(splitByChar('/', payload_attachment_url), length(splitByChar('/', payload_attachment_url)))" }],
      columns: colAliases.map((a) => ({ alias: a, column: [a] })),
      script: false,
      params: { TRACEID: [traceId], DATE: [date], END_DATE: [endDate || date] },
      extendParams: [],
    });

    const fetchPage = async (pageNo) => {
      let resp;
      try {
        resp = await fetch(`/api/v1/shares/execute?executeToken=${encodeURIComponent(token)}`, {
          method: "POST", credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildBody(pageNo)),
        });
      } catch (e) {
        return { ok: false, status: "query_error", error: String(e) };
      }
      if (resp.status === 401 || resp.status === 403) return { ok: false, status: "auth_required", error: `HTTP ${resp.status}` };
      if (!resp.ok) return { ok: false, status: "query_error", error: `HTTP ${resp.status}` };
      let j;
      try { j = await resp.json(); } catch (e) { return { ok: false, status: "query_error", error: String(e) }; }
      if (!j.success) return { ok: false, status: "query_error", error: j.exception || j.message || "API returned success:false" };
      return { ok: true, data: j.data };
    };

    const first = await fetchPage(1);
    if (!first.ok) return { status: first.status, error: first.error, records: [], pagination: null };

    const total = first.data?.pageInfo?.total ?? 0;
    if (total === 0) return { status: "no_logs", records: [], pagination: { total: 0, currentPage: 1, pageCount: 1, complete: true } };
    const toRecord = (rowArr, page, rowNum) => {
      const raw = Object.fromEntries(colAliases.map((alias, i) => [fieldMap[alias] || alias, rowArr[i] ?? ""]));
      return normalize(raw, page, rowNum);
    };
    const firstRecords = (first.data?.rows ?? []).map((row, index) =>
      toRecord(row, 1, index + 1),
    );
    if (total > 1000) {
      return cacheResult(
        "truncated",
        firstRecords,
        { total, currentPage: 1, pageCount: Math.ceil(total / pageSize), complete: false },
        `total ${total} exceeds 1000; pause and ask user before continuing`,
      );
    }

    const pageCount = Math.ceil(total / pageSize);
    const allRecords = [...firstRecords];
    for (let p = 2; p <= pageCount; p++) {
      const pg = await fetchPage(p);
      if (!pg.ok) {
        return cacheResult(
          pg.status,
          allRecords,
          { total, currentPage: p - 1, pageCount, complete: false },
          pg.error,
        );
      }
      (pg.data?.rows ?? []).forEach((r, i) => allRecords.push(toRecord(r, p, i + 1)));
    }

    if (allRecords.length !== total) {
      return cacheResult(
        "truncated",
        allRecords,
        { total, currentPage: pageCount, pageCount, complete: false },
        `row count mismatch: expected ${total}, received ${allRecords.length}`,
      );
    }

    return cacheResult(
      "success",
      allRecords,
      { total, currentPage: pageCount, pageCount, complete: true },
    );
  };

  queryLogs.readChunk = (params) => {
    const { queryId, cursor = 0, maxChars = defaultChunkChars } = params || {};
    const cached = resultStore.get(queryId);
    if (!cached) {
      return { status: "cache_miss", error: "queryId not found; rerun the query", records: [] };
    }
    if (!Number.isInteger(cursor) || cursor < 0 || cursor > cached.records.length) {
      return { status: "query_error", error: "cursor out of range", records: [] };
    }
    if (!Number.isInteger(maxChars) || maxChars < 256 || maxChars > maxChunkChars) {
      return { status: "query_error", error: `maxChars must be an integer between 256 and ${maxChunkChars}`, records: [] };
    }

    const records = [];
    let nextCursor = cursor;
    let returnedChars = 2;
    let oversizedRecord = false;
    while (nextCursor < cached.records.length) {
      const record = cached.records[nextCursor];
      const recordChars = JSON.stringify(record).length + (records.length ? 1 : 0);
      if (records.length && returnedChars + recordChars > maxChars) break;
      if (!records.length && returnedChars + recordChars > maxChars) oversizedRecord = true;
      records.push(record);
      returnedChars += recordChars;
      nextCursor += 1;
    }
    return {
      status: "success",
      queryId,
      cursor,
      nextCursor,
      complete: nextCursor >= cached.records.length,
      returnedChars,
      oversizedRecord,
      records,
    };
  };

  return queryLogs;
}

function installBrowserRuntime(root = globalThis) {
  const tpdDependencies = {
    parseAccessToken,
    extractTraceCandidates,
    extractTimeCandidates,
    buildQueryPlan,
    extractAttachments,
  };
  const baizeDependencies = {
    normalizeBaizeRecord,
    fieldMap: BAIZE_API_FIELD_MAP,
    viewId: BAIZE_VIEW_ID,
    colAliases: BAIZE_COLS,
  };
  const baizeQuery = baizeApiEvaluateMain(baizeDependencies);
  const hostIs = (expected) =>
    String(root.location?.hostname ?? "").toLowerCase() === expected;
  const wrongOrigin = (expected) => ({
    status: "wrong_origin",
    error: `expected ${expected}, got ${String(root.location?.hostname ?? "unknown")}`,
  });

  const runtime = Object.freeze({
    version: "1",
    extractTpd() {
      if (!hostIs("tpd.changyan.cn")) return wrongOrigin("tpd.changyan.cn");
      return tpdEvaluateMain(tpdDependencies);
    },
    queryBaize(params) {
      if (!hostIs("baize.changyan.com")) return wrongOrigin("baize.changyan.com");
      return baizeQuery(params);
    },
    readBaizeChunk(params) {
      if (!hostIs("baize.changyan.com")) return wrongOrigin("baize.changyan.com");
      return baizeQuery.readChunk(params);
    },
    readBaizePage() {
      if (!hostIs("baize.changyan.com")) return wrongOrigin("baize.changyan.com");
      return baizeEvaluateMain({ normalizeBaizeRecord });
    },
  });

  Object.defineProperty(root, "__tpdLogSkill", {
    value: runtime,
    configurable: true,
    enumerable: false,
    writable: false,
  });
  // Backward-compatible alias for sessions that still use the old micro-call.
  Object.defineProperty(root, "__tpdBaizeQuery", {
    value: baizeQuery,
    configurable: true,
    enumerable: false,
    writable: false,
  });
  return { status: "installed", version: runtime.version };
}

function buildBaizeApiEvaluateSource(query) {
  return `async () => {
    const __NORMALIZE_BAIZE_RECORD__ = ${normalizeBaizeRecord.toString()};
    const __BAIZE_API_FIELD_MAP__ = ${JSON.stringify(BAIZE_API_FIELD_MAP)};
    const __BAIZE_VIEW_ID__ = ${JSON.stringify(BAIZE_VIEW_ID)};
    const __BAIZE_COLS__ = ${JSON.stringify(BAIZE_COLS)};
    const __BAIZE_QUERY__ = ${JSON.stringify(query)};
    window.__tpdBaizeQuery = (${baizeApiEvaluateMain.toString()})();
    return window.__tpdBaizeQuery(__BAIZE_QUERY__);
  }`;
}

/**
 * One-shot installer: defines the paginating query closure once and parks it on
 * window.__tpdBaizeQuery. Emit and run this a single time per session so the big
 * function body enters the conversation only once; every subsequent query uses
 * the tiny caller from buildBaizeCallSource instead of re-transmitting the blob.
 */
function buildBaizeInstallSource() {
  return `() => {
    const __NORMALIZE_BAIZE_RECORD__ = ${normalizeBaizeRecord.toString()};
    const __BAIZE_API_FIELD_MAP__ = ${JSON.stringify(BAIZE_API_FIELD_MAP)};
    const __BAIZE_VIEW_ID__ = ${JSON.stringify(BAIZE_VIEW_ID)};
    const __BAIZE_COLS__ = ${JSON.stringify(BAIZE_COLS)};
    window.__tpdBaizeQuery = (${baizeApiEvaluateMain.toString()})();
    return { status: "installed", viewId: __BAIZE_VIEW_ID__ };
  }`;
}

/**
 * Tiny per-query caller (~1 line of real payload). Requires buildBaizeInstallSource
 * to have run in the same page context; if the page was reloaded/navigated and the
 * closure is gone, returns { status: "not_installed" } so the caller re-installs.
 */
function buildBaizeCallSource(query) {
  return `() => {
    if (typeof window.__tpdBaizeQuery !== "function") {
      return { status: "not_installed", error: "window.__tpdBaizeQuery missing; emit --emit baize-install once, then retry this query" };
    }
    return window.__tpdBaizeQuery(${JSON.stringify(query)});
  }`;
}

function buildBaizeChunkSource(request) {
  return `() => {
    if (
      typeof window.__tpdBaizeQuery !== "function" ||
      typeof window.__tpdBaizeQuery.readChunk !== "function"
    ) {
      return { status: "not_installed", error: "Baize query cache missing; emit --emit baize-install and rerun the query" };
    }
    return window.__tpdBaizeQuery.readChunk(${JSON.stringify(request)});
  }`;
}

function main(argv) {
  const emitIndex = argv.indexOf("--emit");
  if (emitIndex === -1 || !argv[emitIndex + 1]) {
    process.stderr.write("Usage: node browser-evaluate.cjs --emit <tpd|baize|baize-install|baize-call|baize-chunk|baize-api>\n");
    return 2;
  }
  const target = argv[emitIndex + 1];
  const getArg = (flag) => {
    const i = argv.indexOf(flag);
    return i === -1 ? undefined : argv[i + 1];
  };
  if (target === "tpd") process.stdout.write(buildTpdEvaluateSource());
  else if (target === "baize") process.stdout.write(buildBaizeEvaluateSource());
  else if (target === "baize-install") process.stdout.write(buildBaizeInstallSource());
  else if (target === "baize-chunk") {
    const queryId = getArg("--query-id");
    const cursorRaw = getArg("--cursor") ?? "0";
    const maxCharsRaw = getArg("--max-chars") ?? "40000";
    const cursor = Number(cursorRaw);
    const maxChars = Number(maxCharsRaw);
    if (
      !queryId ||
      !Number.isInteger(cursor) ||
      cursor < 0 ||
      !Number.isInteger(maxChars) ||
      maxChars < 256 ||
      maxChars > 100000
    ) {
      process.stderr.write(
        "Usage: node browser-evaluate.cjs --emit baize-chunk --query-id <id> [--cursor <n>] [--max-chars <256-100000>]\n",
      );
      return 2;
    }
    process.stdout.write(buildBaizeChunkSource({ queryId, cursor, maxChars }));
  }
  else if (target === "baize-api" || target === "baize-call") {
    const traceId = getArg("--trace");
    const date = getArg("--date");
    const endDate = getArg("--end-date") || date;
    const pageSizeRaw = getArg("--page-size");
    if (!traceId || !date) {
      process.stderr.write(
        `Usage: node browser-evaluate.cjs --emit ${target} --trace <traceId> --date <YYYY-MM-DD> [--end-date <YYYY-MM-DD>] [--page-size <n>]\n`,
      );
      return 2;
    }
    const validTrace =
      /^tencentyun@[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(traceId) ||
      /^[0-9a-z]{8}(?:-[0-9a-z]{4}){3}-[0-9a-z]{12}$/.test(traceId);
    const pageSize = pageSizeRaw === undefined ? undefined : Number(pageSizeRaw);
    if (
      !validTrace ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      endDate !== date ||
      (pageSize !== undefined &&
        (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 1000))
    ) {
      process.stderr.write("Invalid traceId/date/page-size; queries must cover exactly one YYYY-MM-DD day and page-size must be 1-1000.\n");
      return 2;
    }
    const query = { traceId, date, endDate };
    if (pageSize !== undefined) query.pageSize = pageSize;
    if (target === "baize-call") process.stdout.write(buildBaizeCallSource(query));
    else process.stdout.write(buildBaizeApiEvaluateSource(query));
  } else {
    process.stderr.write(`Unknown target: ${target}\n`);
    return 2;
  }
  return 0;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    parseAccessToken,
    extractTraceCandidates,
    extractTimeCandidates,
    buildQueryPlan,
    parseLabeledTimes,
    extractAttachments,
    formatTimestamp,
    normalizeBaizeRecord,
    installBrowserRuntime,
    buildTpdEvaluateSource,
    buildBaizeEvaluateSource,
    buildBaizeApiEvaluateSource,
    buildBaizeInstallSource,
    buildBaizeCallSource,
    buildBaizeChunkSource,
    BAIZE_VIEW_ID,
    BAIZE_API_FIELD_MAP,
    BAIZE_COLS,
  };

  if (require.main === module) {
    process.exitCode = main(process.argv.slice(2));
  }
} else {
  installBrowserRuntime(globalThis);
}
