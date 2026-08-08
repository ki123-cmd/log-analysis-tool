"use strict";

// 自包含：序列化后会作为查询函数的同级依赖注入浏览器执行，因此把
// redactAccessToken/stripOcrCoords 内联为嵌套函数，不依赖任何模块级共享变量。
function normalizeBaizeRecord(raw, page, row) {
  const redactAccessToken = (logDetail) => {
    if (typeof logDetail !== "string" || !logDetail) return logDetail;
    const jwtPattern = /\beyJ[\w-]+\.[\w-]+\.[\w-]*\b/g;
    return logDetail.replace(jwtPattern, "[REDACTED_JWT]");
  };
  const stripOcrCoords = (responseBody) => {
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
  };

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
    logDetail: redactAccessToken(String(pick("log_detail"))),
    responseBody: stripOcrCoords(String(pick("response_body"))),
    errorInfo: String(pick("errorInfo")),
    requestUrl: String(pick("请求URL")),
    traceId: String(pick("traceId", "traceID")),
    statusCode,
    executionResult,
    durationMs: String(pick("请求耗时(ms)")),
    source: { page, row },
  };
  // raw 只保留未提升到顶层的页面独有字段，避免大字段序列化两遍。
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

// API alias → UI display-name mapping, 与白泽 dashboard 的列定义一一对应。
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
const BAIZE_HOST = "baize.changyan.com";
// shareDashboard id from https://baize.changyan.com/shareDashboard/<id>?type=NONE.
// authenticationMode is "NONE" for this share, so /api/v1/shares/<id>/viz mints an
// executeToken without any login/session — see scripts/baize-direct-query.cjs.
const BAIZE_SHARE_ID = "d84da9ecd5d04d7cb1406c1ac79a4105";

/**
 * traceId 可选；不传时查询体里不带 TRACEID 过滤，只按日期范围查（已在真实
 * 已登录会话里实测：省略 TRACEID key 与传空数组行为一致，取更简单的省略方式）。
 * date 必填，endDate 可选（默认等于 date），允许 endDate > date 的多日范围。
 * 返回值形状为 manifest + queryId，
 * 完整记录留在页面内存里，靠 readChunk 分块取回。
 */
function baizeQueryMain(dependencies) {
  const normalize =
    dependencies?.normalizeBaizeRecord ?? __NORMALIZE_BAIZE_RECORD__;
  const fieldMap = dependencies?.fieldMap ?? __BAIZE_API_FIELD_MAP__;
  const viewId = dependencies?.viewId ?? __BAIZE_VIEW_ID__;
  const colAliases = dependencies?.colAliases ?? __BAIZE_COLS__;
  const resultStore = new Map();
  let resultSequence = 0;
  const defaultChunkChars = 40000;
  const maxChunkChars = 100000;

  const summarize = (records) => {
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
  };

  const cacheResult = (status, records, pagination, error) => {
    const queryId = `logsearch-${++resultSequence}`;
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
    if (!traceId) {
      return {
        status: "trace_id_required",
        error: "traceId is required; ask the user for a traceId before querying",
        records: [],
        pagination: null,
      };
    }
    const effectiveEndDate = endDate || date;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{4}-\d{2}-\d{2}$/.test(effectiveEndDate)) {
      return { status: "query_error", error: "date/endDate must be YYYY-MM-DD", records: [], pagination: null };
    }
    if (effectiveEndDate < date) {
      return { status: "query_error", error: "endDate must not be before date", records: [], pagination: null };
    }
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 1000) {
      return { status: "query_error", error: "pageSize must be an integer between 1 and 1000", records: [], pagination: null };
    }

    const entries = performance.getEntriesByType("resource")
      .map((e) => e.name)
      .filter((n) => n.includes("/api/v1/shares/execute?executeToken="));
    if (!entries.length) {
      return { status: "auth_required", error: "executeToken not found; navigate to Baize dashboard first", records: [], pagination: null };
    }
    const token = new URL(entries[entries.length - 1]).searchParams.get("executeToken");

    const queryParams = { DATE: [date], END_DATE: [effectiveEndDate], TRACEID: [traceId] };

    const buildBody = (pageNo) => ({
      viewId,
      aggregators: [], individualAggregators: [], groups: [], filters: [],
      orders: [{ column: ["start_time"], operator: "DESC" }],
      pageInfo: { countTotal: true, pageNo, pageSize },
      functionColumns: [{ alias: "file_name", snippet: "arrayElement(splitByChar('/', payload_attachment_url), length(splitByChar('/', payload_attachment_url)))" }],
      columns: colAliases.map((a) => ({ alias: a, column: [a] })),
      script: false,
      params: queryParams,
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
    const firstRecords = (first.data?.rows ?? []).map((row, index) => toRecord(row, 1, index + 1));
    if (total > 1000) {
      return cacheResult(
        "truncated",
        firstRecords,
        { total, currentPage: 1, pageCount: Math.ceil(total / pageSize), complete: false },
        `total ${total} exceeds 1000; narrow the date range before continuing`,
      );
    }

    const pageCount = Math.ceil(total / pageSize);
    const allRecords = [...firstRecords];
    for (let p = 2; p <= pageCount; p++) {
      const pg = await fetchPage(p);
      if (!pg.ok) {
        return cacheResult(pg.status, allRecords, { total, currentPage: p - 1, pageCount, complete: false }, pg.error);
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

    return cacheResult("success", allRecords, { total, currentPage: pageCount, pageCount, complete: true });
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
  const dependencies = {
    normalizeBaizeRecord,
    fieldMap: BAIZE_API_FIELD_MAP,
    viewId: BAIZE_VIEW_ID,
    colAliases: BAIZE_COLS,
  };
  const query = baizeQueryMain(dependencies);
  const hostIs = (expected) =>
    String(root.location?.hostname ?? "").toLowerCase() === expected;
  const wrongOrigin = () => ({
    status: "wrong_origin",
    error: `expected ${BAIZE_HOST}, got ${String(root.location?.hostname ?? "unknown")}`,
    records: [],
    pagination: null,
  });

  const runtime = Object.freeze({
    version: "1",
    async queryLogs(params) {
      if (!hostIs(BAIZE_HOST)) return wrongOrigin();
      return query(params);
    },
    readChunk(params) {
      if (!hostIs(BAIZE_HOST)) return wrongOrigin();
      return query.readChunk(params);
    },
  });
  Object.defineProperty(root, "__logSearchSkill", {
    value: runtime,
    configurable: true,
    enumerable: false,
    writable: false,
  });
  return { status: "installed", version: runtime.version };
}

/**
 * 一次性源码：安装查询闭包到 window.__logSearchQuery，执行一次查询，并且——
 * 只要查到了记录——在同一次 browser_evaluate 里顺带读第一块 chunk 一起带回来。
 * 这样绝大多数"结果不超过一个 chunk"的查询只需要一次 browser_evaluate 往返，
 * 不用查完manifest 后再单独发一次请求去读 chunk 0。
 * 结果超过一个 chunk（`firstChunk.complete === false`）时，后续 chunk 仍然用
 * buildChunkSource 单独读取。
 * 不依赖 Playwright MCP 的 --init-script（避免跟其他 skill 的注入脚本冲突），
 * 每次查询都通过 browser_evaluate 直接传入这段完整源码执行。
 */
function buildQuerySource(query, chunkMaxChars = 40000) {
  return `async () => {
    const __NORMALIZE_BAIZE_RECORD__ = ${normalizeBaizeRecord.toString()};
    const __BAIZE_API_FIELD_MAP__ = ${JSON.stringify(BAIZE_API_FIELD_MAP)};
    const __BAIZE_VIEW_ID__ = ${JSON.stringify(BAIZE_VIEW_ID)};
    const __BAIZE_COLS__ = ${JSON.stringify(BAIZE_COLS)};
    const __BAIZE_HOST__ = ${JSON.stringify(BAIZE_HOST)};
    window.__logSearchQuery = (${baizeQueryMain.toString()})();
    const manifest = await window.__logSearchQuery(${JSON.stringify(query)});
    if (!manifest.queryId || !manifest.summary || manifest.summary.cachedRecords === 0) {
      return manifest;
    }
    const firstChunk = window.__logSearchQuery.readChunk({
      queryId: manifest.queryId,
      cursor: 0,
      maxChars: ${JSON.stringify(chunkMaxChars)},
    });
    return { ...manifest, firstChunk };
  }`;
}

/**
 * 分块读取的小函数：复用同一页面内 buildQuerySource 留下的
 * window.__logSearchQuery 闭包。若页面已刷新/跳转导致闭包丢失，
 * 返回 not_installed，调用方需要重新发起一次查询。
 */
function buildChunkSource(request) {
  return `() => {
    if (
      typeof window.__logSearchQuery !== "function" ||
      typeof window.__logSearchQuery.readChunk !== "function"
    ) {
      return { status: "not_installed", error: "Query cache missing; rerun the query and then read chunks again" };
    }
    return window.__logSearchQuery.readChunk(${JSON.stringify(request)});
  }`;
}

function main(argv) {
  const emitIndex = argv.indexOf("--emit");
  if (emitIndex === -1 || !argv[emitIndex + 1]) {
    process.stderr.write("Usage: node browser-evaluate.cjs --emit <query|chunk> [options]\n");
    return 2;
  }
  const target = argv[emitIndex + 1];
  const getArg = (flag) => {
    const i = argv.indexOf(flag);
    return i === -1 ? undefined : argv[i + 1];
  };

  if (target === "query") {
    const traceId = getArg("--trace");
    const date = getArg("--date");
    const endDate = getArg("--end-date") || date;
    const pageSizeRaw = getArg("--page-size");
    const chunkMaxCharsRaw = getArg("--chunk-max-chars") ?? "40000";
    if (!traceId || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate) || endDate < date) {
      process.stderr.write(
        "Usage: node browser-evaluate.cjs --emit query --trace <traceId> --date <YYYY-MM-DD> [--end-date <YYYY-MM-DD>] [--page-size <1-1000>] [--chunk-max-chars <256-100000>]\n",
      );
      return 2;
    }
    const pageSize = pageSizeRaw === undefined ? undefined : Number(pageSizeRaw);
    if (pageSize !== undefined && (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 1000)) {
      process.stderr.write("page-size must be an integer between 1 and 1000\n");
      return 2;
    }
    const chunkMaxChars = Number(chunkMaxCharsRaw);
    if (!Number.isInteger(chunkMaxChars) || chunkMaxChars < 256 || chunkMaxChars > 100000) {
      process.stderr.write("chunk-max-chars must be an integer between 256 and 100000\n");
      return 2;
    }
    const query = { traceId, date, endDate };
    if (pageSize !== undefined) query.pageSize = pageSize;
    process.stdout.write(buildQuerySource(query, chunkMaxChars));
  } else if (target === "chunk") {
    const queryId = getArg("--query-id");
    const cursorRaw = getArg("--cursor") ?? "0";
    const maxCharsRaw = getArg("--max-chars") ?? "40000";
    const cursor = Number(cursorRaw);
    const maxChars = Number(maxCharsRaw);
    if (!queryId || !Number.isInteger(cursor) || cursor < 0 || !Number.isInteger(maxChars) || maxChars < 256 || maxChars > 100000) {
      process.stderr.write(
        "Usage: node browser-evaluate.cjs --emit chunk --query-id <id> [--cursor <n>] [--max-chars <256-100000>]\n",
      );
      return 2;
    }
    process.stdout.write(buildChunkSource({ queryId, cursor, maxChars }));
  } else {
    process.stderr.write(`Unknown target: ${target}\n`);
    return 2;
  }
  return 0;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    normalizeBaizeRecord,
    installBrowserRuntime,
    buildQuerySource,
    buildChunkSource,
    BAIZE_VIEW_ID,
    BAIZE_API_FIELD_MAP,
    BAIZE_COLS,
    BAIZE_HOST,
    BAIZE_SHARE_ID,
  };

  if (require.main === module) {
    process.exitCode = main(process.argv.slice(2));
  }
} else {
  installBrowserRuntime(globalThis);
}
