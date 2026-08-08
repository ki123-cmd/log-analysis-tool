"use strict";

// eduaiplat 直连接口查询：不经过浏览器/Playwright，纯 Node HTTP 调用。
// 需要提供有效的 token（从 iframe 内 localStorage 获取，有效期约 2 小时）。

const fs = require("fs");
const path = require("path");

const EDUAIPLAT_HOST = "admin.eduaiplat.com";
const EDUAIPLAT_API_BASE = `https://${EDUAIPLAT_HOST}/log-manage/api/v1/logs`;
const REQUEST_TIMEOUT_MS = 30000;
const MAX_SEARCH_ROWS = 200;
const MAX_DETAIL_PAGES_PER_DIALOG = 10;
const MAX_TOTAL_RECORDS = 500;

// 复用 eduaiplat-browser-evaluate.cjs 的归一化函数
function normalizeEduaiplatRecord(raw, searchRow, recordIndex) {
  const redactSecrets = (value) => {
    const jwtPattern = /\beyJ[\w-]+\.[\w-]+\.[\w-]*\b/g;
    if (typeof value === "string") {
      return jwtPattern.test(value) ? value.replace(jwtPattern, "[REDACTED_JWT]") : value;
    }
    if (Array.isArray(value)) return value.map(redactSecrets);
    if (value && typeof value === "object") {
      const out = {};
      for (const [key, val] of Object.entries(value)) out[key] = redactSecrets(val);
      return out;
    }
    return value;
  };

  const eventType = raw.eventType || (raw.type === "#API_REQUEST" ? "request" : raw.type === "#API_RESPONSE" ? "response" : "");
  const retCode = raw.responseInfo && typeof raw.responseInfo.retCode === "number" ? raw.responseInfo.retCode : undefined;
  const bodyCode = raw.responseInfo?.responseBody && typeof raw.responseInfo.responseBody.code === "number" ? raw.responseInfo.responseBody.code : undefined;
  const level =
    eventType === "response"
      ? (retCode === 0 && (bodyCode === undefined || bodyCode === 0) ? "info" : "error")
      : "info";

  const { "@timestamp": _ts, eventType: _et, type: _type, abilityCode: _ab, traceId: _tid, timestamp: _ts2, ...rest } = raw;

  return {
    time: String(raw["@timestamp"] || ""),
    level,
    service: raw.serviceInfo?.serviceName || "unknown",
    eventType,
    abilityCode: raw.abilityCode || "",
    traceId: String(raw.traceId || searchRow?.traceId || ""),
    raw: redactSecrets(rest),
    source: {
      dialogId: searchRow?.dialogId ?? "",
      hour: searchRow?.hour ?? "",
      pdate: searchRow?.pdate ?? "",
      row: recordIndex,
    },
  };
}

async function post(url, body, token) {
  let resp;
  try {
    resp = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json;charset=UTF-8",
        authorization: token,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (e) {
    return { ok: false, status: "query_error", error: `fetch failed: ${e.message}` };
  }
  if (resp.status === 401 || resp.status === 403) {
    return { ok: false, status: "auth_required", error: `HTTP ${resp.status} - token may have expired` };
  }
  if (!resp.ok) {
    return { ok: false, status: "query_error", error: `HTTP ${resp.status}` };
  }
  let j;
  try {
    j = await resp.json();
  } catch (e) {
    return { ok: false, status: "query_error", error: `response parse failed: ${e.message}` };
  }
  if (j.code !== 200) {
    return { ok: false, status: "query_error", error: j.message || `API returned code ${j.code}` };
  }
  return { ok: true, data: j.data };
}

async function queryLogs(query) {
  const { traceId, date, endDate: endDateRaw, requestId, deviceId, pageSize: pageSizeRaw, token } = query || {};

  if (!token) {
    return {
      status: "auth_required",
      error: "token is required; provide a valid token from localStorage",
    };
  }

  if (!traceId) {
    return {
      status: "trace_id_required",
      error: "traceId is required; ask the user for a traceId before querying",
    };
  }

  const endDate = endDateRaw || date;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    return { status: "query_error", error: "date/endDate must be YYYY-MM-DD" };
  }
  if (endDate < date) {
    return { status: "query_error", error: "endDate must not be before date" };
  }

  const searchPageSize = pageSizeRaw ?? 50;
  if (!Number.isInteger(searchPageSize) || searchPageSize < 1 || searchPageSize > MAX_SEARCH_ROWS) {
    return { status: "query_error", error: `pageSize must be an integer between 1 and ${MAX_SEARCH_ROWS}` };
  }

  // 第一步：搜索匹配的对话
  const searchResult = await post(
    `${EDUAIPLAT_API_BASE}/search`,
    {
      timeRange: [`${date} 00:00:00`, `${endDate} 23:59:59`],
      startTime: `${date} 00:00:00`,
      endTime: `${endDate} 23:59:59`,
      deviceId: deviceId || "",
      appId: "",
      traceId,
      requestId: requestId || "",
      userId: "",
      solution: "",
      retResult: "",
      abilityCode: "",
      pageSize: searchPageSize,
      pageNum: 1,
    },
    token
  );

  if (!searchResult.ok) {
    return { status: searchResult.status, error: searchResult.error };
  }

  const searchTotal = searchResult.data?.pagination?.total ?? 0;
  if (searchTotal === 0) {
    return {
      status: "no_logs",
      pagination: { total: 0, currentPage: 1, pageCount: 1, complete: true },
      records: [],
    };
  }

  const searchRows = searchResult.data?.list ?? [];
  const rowsTruncated = searchTotal > searchRows.length;

  // 第二步：逐个对话获取详情
  const allRecords = [];
  let recordsTruncated = false;

  for (const row of searchRows) {
    if (allRecords.length >= MAX_TOTAL_RECORDS) {
      recordsTruncated = true;
      break;
    }

    let dialogRecordIndex = 0;
    let dialogTruncated = false;

    for (let page = 1; page <= MAX_DETAIL_PAGES_PER_DIALOG; page++) {
      const detailResult = await post(
        `${EDUAIPLAT_API_BASE}/starrocks/query/page`,
        {
          traceId: row.traceId,
          hour: row.hour,
          pdate: row.pdate,
          source: row.source,
          dialogId: row.dialogId,
          serviceName: "",
          logContent: "",
          pageNum: page,
          pageSize: 100,
        },
        token
      );

      if (!detailResult.ok) {
        return {
          status: detailResult.status,
          error: detailResult.error,
          pagination: { total: searchTotal, currentPage: 1, pageCount: 1, complete: false },
          records: allRecords,
        };
      }

      const list = detailResult.data?.list ?? [];
      for (const item of list) {
        dialogRecordIndex += 1;
        allRecords.push(normalizeEduaiplatRecord(item, row, dialogRecordIndex));
        if (allRecords.length >= MAX_TOTAL_RECORDS) {
          recordsTruncated = true;
          break;
        }
      }

      if (recordsTruncated) break;

      const detailTotal = detailResult.data?.pagination?.total ?? list.length;
      const fetchedSoFar = page * 100;
      if (fetchedSoFar >= detailTotal) break;
      if (page === MAX_DETAIL_PAGES_PER_DIALOG && fetchedSoFar < detailTotal) {
        dialogTruncated = true;
      }
    }

    if (dialogTruncated) recordsTruncated = true;
    if (recordsTruncated) break;
  }

  const truncated = rowsTruncated || recordsTruncated;
  const status = truncated ? "truncated" : "success";
  const error = truncated
    ? `matched ${searchTotal} dialog(s) and/or exceeded the ${MAX_TOTAL_RECORDS}-record cap; only a partial result was collected — narrow the date range or add requestId/deviceId to continue`
    : undefined;

  return {
    status,
    ...(error ? { error } : {}),
    pagination: { total: searchTotal, currentPage: 1, pageCount: 1, complete: !truncated },
    records: allRecords,
  };
}

function summarize(records) {
  const byLevel = new Map();
  const byService = new Map();
  let serializedChars = 0;
  let earliest = null;
  let latest = null;
  for (const record of records) {
    byLevel.set(record.level, (byLevel.get(record.level) ?? 0) + 1);
    byService.set(record.service, (byService.get(record.service) ?? 0) + 1);
    serializedChars += JSON.stringify(record).length;
    if (record.time) {
      if (earliest === null || record.time < earliest) earliest = record.time;
      if (latest === null || record.time > latest) latest = record.time;
    }
  }
  return {
    cachedRecords: records.length,
    serializedChars,
    byLevel: Object.fromEntries(byLevel),
    byService: Object.fromEntries(byService),
    timeRange: { earliest, latest },
  };
}

function slugify(value) {
  return String(value).replace(/[^a-zA-Z0-9_.-]/g, "_");
}

async function main(argv) {
  const getArg = (flag) => {
    const i = argv.indexOf(flag);
    return i === -1 ? undefined : argv[i + 1];
  };

  const traceId = getArg("--trace");
  const date = getArg("--date");
  const endDate = getArg("--end-date") || date;
  const requestId = getArg("--request-id");
  const deviceId = getArg("--device-id");
  const pageSizeRaw = getArg("--page-size");
  const token = getArg("--token");
  const outDir = getArg("--out-dir") || "./log-search-output";

  if (!traceId || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate) || endDate < date) {
    process.stderr.write(
      "Usage: node eduaiplat-direct-query.cjs --trace <traceId> --date <YYYY-MM-DD> [--end-date <YYYY-MM-DD>] --token <token> [--request-id <requestId>] [--device-id <deviceId>] [--page-size <1-200>] [--out-dir <dir>]\n"
    );
    return 2;
  }

  if (!token) {
    process.stderr.write("--token is required; get it from localStorage.getItem('token') in the iframe\n");
    return 2;
  }

  const pageSize = pageSizeRaw === undefined ? undefined : Number(pageSizeRaw);
  if (pageSize !== undefined && (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > MAX_SEARCH_ROWS)) {
    process.stderr.write(`page-size must be an integer between 1 and ${MAX_SEARCH_ROWS}\n`);
    return 2;
  }

  const result = await queryLogs({ traceId, date, endDate, requestId, deviceId, pageSize, token });
  const summary = result.records && result.records.length > 0 ? summarize(result.records) : undefined;

  const output = {
    status: result.status,
    ...(result.error ? { error: result.error } : {}),
    query: { traceId, date, endDate },
    ...(summary ? { summary } : {}),
    ...(result.pagination ? { pagination: result.pagination } : {}),
  };

  if (result.records && result.records.length > 0) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const slug = `${slugify(traceId)}_${date}_${endDate}`;
    const fileName = `${slug}_eduaiplat_${timestamp}.json`;
    const filePath = path.join(outDir, fileName);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(
      filePath,
      JSON.stringify(
        { query: { traceId, date, endDate }, summary, pagination: result.pagination, records: result.records },
        null,
        2
      ),
      "utf8"
    );
    output.outputFile = filePath;
  }

  process.stdout.write(JSON.stringify(output, null, 2) + "\n");
  return 0;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { queryLogs, summarize };

  if (require.main === module) {
    main(process.argv.slice(2)).then(
      (code) => {
        process.exitCode = code;
      },
      (e) => {
        process.stderr.write(`Unexpected error: ${e && e.stack ? e.stack : e}\n`);
        process.exitCode = 1;
      }
    );
  }
}
