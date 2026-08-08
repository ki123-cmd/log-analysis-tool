"use strict";

// 白泽直连接口查询：不经过浏览器/Playwright，纯 Node 两次 HTTP 调用。
// 前提（已实测验证，见 references/session-auth.md 白泽小节）：这个 shareDashboard
// 的 authenticationMode 是 "NONE"（公开免登录分享），/api/v1/shares/{id}/viz 不需要
// 任何 Cookie/Token 就能拿到 executeToken，所以完全不需要浏览器会话。
//
// 用 Node 内置 fetch，不要用 curl.exe —— 实测这台机器上 curl.exe 会被本地代理
// （环境变量 https_proxy 指向的 127.0.0.1 端口）卡死到 TLS 握手失败，Node fetch
// 默认不读那个代理环境变量，直连即可成功。

const fs = require("fs");
const path = require("path");

const {
  normalizeBaizeRecord,
  BAIZE_API_FIELD_MAP,
  BAIZE_VIEW_ID,
  BAIZE_COLS,
  BAIZE_HOST,
  BAIZE_SHARE_ID,
} = require("./browser-evaluate.cjs");

const VIZ_URL = `https://${BAIZE_HOST}/api/v1/shares/${BAIZE_SHARE_ID}/viz`;
const EXECUTE_URL = `https://${BAIZE_HOST}/api/v1/shares/execute`;
const REQUEST_TIMEOUT_MS = 20000;
const MAX_TOTAL = 1000;

// date ± 1 天，格式仍是 YYYY-MM-DD。用于把调用方传入的原始日期范围，
// 就地扩展成实际发向白泽接口的查询范围——只在这里算一次，调用方不用自己算。
function shiftDate(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  const pad = (n) => String(n).padStart(2, "0");
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

async function mintExecuteToken() {
  let resp;
  try {
    resp = await fetch(VIZ_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/plain, */*" },
      body: JSON.stringify({ authenticationMode: "NONE", id: BAIZE_SHARE_ID }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (e) {
    return { ok: false, status: "query_error", error: `viz request failed: ${e.message}` };
  }
  if (resp.status === 401 || resp.status === 403) {
    return { ok: false, status: "auth_required", error: `viz HTTP ${resp.status}` };
  }
  if (!resp.ok) {
    return { ok: false, status: "query_error", error: `viz HTTP ${resp.status}` };
  }
  let json;
  try {
    json = await resp.json();
  } catch (e) {
    return { ok: false, status: "query_error", error: `viz response parse failed: ${e.message}` };
  }
  const token = json?.data?.executeToken?.[BAIZE_VIEW_ID]?.authorizedToken;
  if (!token) {
    return {
      ok: false,
      status: "auth_required",
      error:
        "executeToken missing for the log-query view; the share link may have been revoked/reconfigured — fall back to the browser retriever",
    };
  }
  return { ok: true, token };
}

function buildBody(pageNo, { traceId, date, endDate, pageSize }) {
  return {
    viewId: BAIZE_VIEW_ID,
    aggregators: [],
    individualAggregators: [],
    groups: [],
    filters: [],
    orders: [{ column: ["start_time"], operator: "DESC" }],
    pageInfo: { countTotal: true, pageNo, pageSize },
    functionColumns: [
      {
        alias: "file_name",
        snippet:
          "arrayElement(splitByChar('/', payload_attachment_url), length(splitByChar('/', payload_attachment_url)))",
      },
    ],
    columns: BAIZE_COLS.map((a) => ({ alias: a, column: [a] })),
    script: false,
    params: { DATE: [date], END_DATE: [endDate], TRACEID: [traceId] },
    extendParams: [],
  };
}

async function fetchPage(token, pageNo, query) {
  let resp;
  try {
    resp = await fetch(`${EXECUTE_URL}?executeToken=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/plain, */*" },
      body: JSON.stringify(buildBody(pageNo, query)),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (e) {
    return { ok: false, status: "query_error", error: e.message };
  }
  if (resp.status === 401 || resp.status === 403) {
    return { ok: false, status: "auth_required", error: `HTTP ${resp.status}` };
  }
  if (!resp.ok) {
    return { ok: false, status: "query_error", error: `HTTP ${resp.status}` };
  }
  let j;
  try {
    j = await resp.json();
  } catch (e) {
    return { ok: false, status: "query_error", error: e.message };
  }
  if (!j.success) {
    return { ok: false, status: "query_error", error: j.exception || j.message || "API returned success:false" };
  }
  return { ok: true, data: j.data };
}

/**
 * traceId/date 必填校验、±1天扩展窗口都由调用方（skill 流程）决定，这里只管执行查询。
 * 返回形状与浏览器方式的 queryLogs 保持一致（status/pagination/records），方便复用同一套
 * "只有 no_logs 代表真的没有数据" 状态约定。
 */
async function queryLogs(query) {
  const { traceId, date, endDate: endDateRaw, pageSize: pageSizeRaw } = query || {};
  if (!traceId) {
    return { status: "trace_id_required", error: "traceId is required; ask the user for a traceId before querying" };
  }
  const endDate = endDateRaw || date;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    return { status: "query_error", error: "date/endDate must be YYYY-MM-DD" };
  }
  if (endDate < date) {
    return { status: "query_error", error: "endDate must not be before date" };
  }
  const pageSize = pageSizeRaw ?? 1000;
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 1000) {
    return { status: "query_error", error: "pageSize must be an integer between 1 and 1000" };
  }

  const minted = await mintExecuteToken();
  if (!minted.ok) return { status: minted.status, error: minted.error };
  const token = minted.token;

  // 直接查±1天扩展窗口（3天），不再先查原始范围看有没有再决定放宽。
  const queriedDate = shiftDate(date, -1);
  const queriedEndDate = shiftDate(endDate, 1);
  const queriedRange = { date: queriedDate, endDate: queriedEndDate };

  const q = { traceId, date: queriedDate, endDate: queriedEndDate, pageSize };
  const first = await fetchPage(token, 1, q);
  if (!first.ok) return { status: first.status, error: first.error };

  const total = first.data?.pageInfo?.total ?? 0;
  if (total === 0) {
    return {
      status: "no_logs",
      queriedRange,
      pagination: { total: 0, currentPage: 1, pageCount: 1, complete: true },
      records: [],
    };
  }

  const toRecord = (rowArr, page, rowNum) => {
    const raw = Object.fromEntries(
      BAIZE_COLS.map((alias, i) => [BAIZE_API_FIELD_MAP[alias] || alias, rowArr[i] ?? ""]),
    );
    return normalizeBaizeRecord(raw, page, rowNum);
  };
  const firstRecords = (first.data?.rows ?? []).map((row, index) => toRecord(row, 1, index + 1));

  if (total > MAX_TOTAL) {
    return {
      status: "truncated",
      error: `total ${total} exceeds ${MAX_TOTAL}; narrow the date range before continuing`,
      queriedRange,
      pagination: { total, currentPage: 1, pageCount: Math.ceil(total / pageSize), complete: false },
      records: firstRecords,
    };
  }

  const pageCount = Math.ceil(total / pageSize);
  const allRecords = [...firstRecords];
  for (let p = 2; p <= pageCount; p++) {
    const pg = await fetchPage(token, p, q);
    if (!pg.ok) {
      return {
        status: pg.status,
        error: pg.error,
        queriedRange,
        pagination: { total, currentPage: p - 1, pageCount, complete: false },
        records: allRecords,
      };
    }
    (pg.data?.rows ?? []).forEach((r, i) => allRecords.push(toRecord(r, p, i + 1)));
  }

  if (allRecords.length !== total) {
    return {
      status: "truncated",
      error: `row count mismatch: expected ${total}, received ${allRecords.length}`,
      queriedRange,
      pagination: { total, currentPage: pageCount, pageCount, complete: false },
      records: allRecords,
    };
  }

  return {
    status: "success",
    queriedRange,
    pagination: { total, currentPage: pageCount, pageCount, complete: true },
    records: allRecords,
  };
}

function summarize(records) {
  const byLevel = new Map();
  const byService = new Map();
  let earliest = null;
  let latest = null;
  for (const record of records) {
    byLevel.set(record.level, (byLevel.get(record.level) ?? 0) + 1);
    byService.set(record.service, (byService.get(record.service) ?? 0) + 1);
    if (record.time) {
      if (earliest === null || record.time < earliest) earliest = record.time;
      if (latest === null || record.time > latest) latest = record.time;
    }
  }
  return {
    cachedRecords: records.length,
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
  const pageSizeRaw = getArg("--page-size");
  const outDir = getArg("--out-dir") || "./log-search-output";

  if (!traceId || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate) || endDate < date) {
    process.stderr.write(
      "Usage: node baize-direct-query.cjs --trace <traceId> --date <YYYY-MM-DD> [--end-date <YYYY-MM-DD>] [--page-size <1-1000>] [--out-dir <dir>]\n",
    );
    return 2;
  }
  const pageSize = pageSizeRaw === undefined ? undefined : Number(pageSizeRaw);
  if (pageSize !== undefined && (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 1000)) {
    process.stderr.write("page-size must be an integer between 1 and 1000\n");
    return 2;
  }

  const result = await queryLogs({ traceId, date, endDate, pageSize });
  const summary = result.records && result.records.length > 0 ? summarize(result.records) : undefined;

  const output = {
    status: result.status,
    ...(result.error ? { error: result.error } : {}),
    query: { traceId, date, endDate },
    ...(result.queriedRange ? { queriedRange: result.queriedRange } : {}),
    ...(summary ? { summary } : {}),
    ...(result.pagination ? { pagination: result.pagination } : {}),
  };

  if (result.records && result.records.length > 0) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const slug = `${slugify(traceId)}_${date}_${endDate}`;
    const fileName = `${slug}_baize_${timestamp}.json`;
    const filePath = path.join(outDir, fileName);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(
      filePath,
      JSON.stringify(
        {
          query: { traceId, date, endDate },
          queriedRange: result.queriedRange,
          summary,
          pagination: result.pagination,
          records: result.records,
        },
        null,
        2,
      ),
      "utf8",
    );
    output.outputFile = filePath;
  }

  process.stdout.write(JSON.stringify(output, null, 2) + "\n");
  return 0;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { queryLogs, mintExecuteToken, summarize, VIZ_URL, EXECUTE_URL };

  if (require.main === module) {
    main(process.argv.slice(2)).then(
      (code) => {
        process.exitCode = code;
      },
      (e) => {
        process.stderr.write(`Unexpected error: ${e && e.stack ? e.stack : e}\n`);
        process.exitCode = 1;
      },
    );
  }
}
