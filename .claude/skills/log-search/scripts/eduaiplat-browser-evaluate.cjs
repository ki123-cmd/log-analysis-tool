"use strict";

// 自包含：序列化后会作为查询函数的同级依赖注入浏览器执行，因此把 redactSecrets
// 内联为嵌套函数，不依赖任何模块级共享变量。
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
  // 只有 response 事件才谈得上"成功/失败"；request 事件本身不代表结果，统一记为 info。
  const level =
    eventType === "response"
      ? (retCode === 0 && (bodyCode === undefined || bodyCode === 0) ? "info" : "error")
      : "info";

  // raw 里去掉已经提升到顶层的标量字段，避免同一段内容被序列化两遍；
  // 嵌套对象（sceneInfo/serviceInfo/requestInfo/responseInfo 等）原样保留在 raw 里，
  // 因为这个平台的日志结构本身是嵌套 JSON，不像白泽那样是打平的表格行，没必要也不该强行拍平。
  const { "@timestamp": _ts, eventType: _et, type: _type, abilityCode: _ab, traceId: _tid, timestamp: _ts2, ...rest } = raw;

  return {
    time: String(raw["@timestamp"] || ""),
    level,
    service: raw.serviceInfo?.serviceName || "unknown",
    eventType,
    abilityCode: raw.abilityCode || "",
    traceId: String(raw.traceId || searchRow?.traceId || ""),
    requestSource: searchRow?.solution || "",
    raw: redactSecrets(rest),
    source: {
      dialogId: searchRow?.dialogId ?? "",
      hour: searchRow?.hour ?? "",
      pdate: searchRow?.pdate ?? "",
      row: recordIndex,
    },
  };
}

const EDUAIPLAT_HOST = "admin.eduaiplat.com";
const EDUAIPLAT_API_BASE = "/log-manage/api/v1/logs";
const MAX_SEARCH_ROWS = 200; // 一次最多处理多少个匹配到的"对话"（dialog），超过则 truncated
const MAX_DETAIL_PAGES_PER_DIALOG = 10; // 单个 dialog 详情最多翻多少页（每页 100 条）
const MAX_TOTAL_RECORDS = 500; // 聚合后的记录总数上限，超过则停止并 truncated（详情记录是嵌套 JSON，比白泽的打平行体积大得多，上限设得更低）

/**
 * traceId 必填（这个平台的检索框支持模糊匹配，但 skill 里始终把用户提供的完整
 * traceId 原样传下去，不做任何截断/模糊化处理——模糊匹配是页面自己的行为，不是
 * 我们主动请求的）。date 必填，endDate 可选（默认等于 date），允许多日范围。
 * requestId/deviceId 可选，透传给 search 接口作为额外过滤条件。
 *
 * 与白泽不同：这个平台的详情接口本身返回的就是体量很小的完整嵌套 JSON（不是
 * 上千行打平的表格），所以不需要白泽那一套 queryId/chunk 分块协议——一次
 * browser_evaluate 调用内部做完"搜索 + 逐个对话取详情"，直接把完整记录数组
 * 一起带回来。
 *
 * 所有可能随环境变化的量（normalize 函数、API base、各种上限）都走 dependencies
 * 参数 + `__PLACEHOLDER__` 兜底的写法，这样 buildQuerySource 序列化这个函数体
 * 时可以把占位符替换成真实值，函数本身不依赖任何模块级共享变量（照抄
 * browser-evaluate.cjs 里 baizeQueryMain 的写法，保证注入到浏览器后能独立运行）。
 */
function eduaiplatQueryMain(dependencies) {
  const normalize = dependencies?.normalizeEduaiplatRecord ?? __NORMALIZE_EDUAIPLAT_RECORD__;
  const apiBase = dependencies?.apiBase ?? __EDUAIPLAT_API_BASE__;
  const maxSearchRows = dependencies?.maxSearchRows ?? __MAX_SEARCH_ROWS__;
  const maxDetailPages = dependencies?.maxDetailPages ?? __MAX_DETAIL_PAGES_PER_DIALOG__;
  const maxTotalRecords = dependencies?.maxTotalRecords ?? __MAX_TOTAL_RECORDS__;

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

  const queryLogs = async (params) => {
    const { traceId, date, endDate, requestId, deviceId, pageSize } = params || {};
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
    const searchPageSize = Number.isInteger(pageSize) && pageSize >= 1 && pageSize <= maxSearchRows ? pageSize : 50;

    const token = typeof localStorage !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) {
      return { status: "auth_required", error: "login token not found in localStorage; log in on this page first", records: [], pagination: null };
    }
    const headers = { "content-type": "application/json;charset=UTF-8", authorization: token };

    const post = async (path, body) => {
      let resp;
      try {
        resp = await fetch(apiBase + path, { method: "POST", headers, body: JSON.stringify(body) });
      } catch (e) {
        return { ok: false, status: "query_error", error: String(e) };
      }
      if (resp.status === 401 || resp.status === 403) return { ok: false, status: "auth_required", error: `HTTP ${resp.status}` };
      if (!resp.ok) return { ok: false, status: "query_error", error: `HTTP ${resp.status}` };
      let j;
      try {
        j = await resp.json();
      } catch (e) {
        return { ok: false, status: "query_error", error: String(e) };
      }
      if (j.code !== 200) return { ok: false, status: "query_error", error: j.message || `API returned code ${j.code}` };
      return { ok: true, data: j.data };
    };

    const searchResult = await post("/search", {
      timeRange: [`${date} 00:00:00`, `${effectiveEndDate} 23:59:59`],
      startTime: `${date} 00:00:00`,
      endTime: `${effectiveEndDate} 23:59:59`,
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
    });
    if (!searchResult.ok) return { status: searchResult.status, error: searchResult.error, records: [], pagination: null };

    const searchTotal = searchResult.data?.pagination?.total ?? 0;
    if (searchTotal === 0) return { status: "no_logs", records: [], pagination: { total: 0, currentPage: 1, pageCount: 1, complete: true } };

    const searchRows = searchResult.data?.list ?? [];
    const rowsTruncated = searchTotal > searchRows.length;

    const allRecords = [];
    let recordsTruncated = false;
    for (const row of searchRows) {
      if (allRecords.length >= maxTotalRecords) {
        recordsTruncated = true;
        break;
      }
      let dialogRecordIndex = 0;
      let dialogTruncated = false;
      for (let page = 1; page <= maxDetailPages; page++) {
        const detailResult = await post("/starrocks/query/page", {
          traceId: row.traceId,
          hour: row.hour,
          pdate: row.pdate,
          source: row.source,
          dialogId: row.dialogId,
          serviceName: "",
          logContent: "",
          pageNum: page,
          pageSize: 100,
        });
        if (!detailResult.ok) {
          return {
            status: detailResult.status,
            error: detailResult.error,
            records: allRecords,
            pagination: { total: searchTotal, currentPage: 1, pageCount: 1, complete: false },
          };
        }
        const list = detailResult.data?.list ?? [];
        for (const item of list) {
          dialogRecordIndex += 1;
          allRecords.push(normalize(item, row, dialogRecordIndex));
          if (allRecords.length >= maxTotalRecords) {
            recordsTruncated = true;
            break;
          }
        }
        if (recordsTruncated) break;
        const detailTotal = detailResult.data?.pagination?.total ?? list.length;
        const fetchedSoFar = page * 100;
        if (fetchedSoFar >= detailTotal) break;
        if (page === maxDetailPages && fetchedSoFar < detailTotal) dialogTruncated = true;
      }
      if (dialogTruncated) recordsTruncated = true;
      if (recordsTruncated) break;
    }

    const truncated = rowsTruncated || recordsTruncated;
    const status = truncated ? "truncated" : "success";
    const error = truncated
      ? `matched ${searchTotal} dialog(s) and/or exceeded the ${maxTotalRecords}-record cap; only a partial result was collected — narrow the date range or add requestId/deviceId to continue`
      : undefined;

    return {
      status,
      ...(error ? { error } : {}),
      summary: summarize(allRecords),
      pagination: { total: searchTotal, currentPage: 1, pageCount: 1, complete: !truncated },
      records: allRecords,
    };
  };

  return queryLogs;
}

function installBrowserRuntime(root = globalThis) {
  const query = eduaiplatQueryMain({
    normalizeEduaiplatRecord,
    apiBase: EDUAIPLAT_API_BASE,
    maxSearchRows: MAX_SEARCH_ROWS,
    maxDetailPages: MAX_DETAIL_PAGES_PER_DIALOG,
    maxTotalRecords: MAX_TOTAL_RECORDS,
  });
  const hostIs = (expected) => String(root.location?.hostname ?? "").toLowerCase() === expected;
  const wrongOrigin = () => ({
    status: "wrong_origin",
    error: `expected ${EDUAIPLAT_HOST}, got ${String(root.location?.hostname ?? "unknown")} — make sure browser_evaluate runs against an element inside the iframe, not the outer admin-assistant.eduaiplat.com page`,
    records: [],
    pagination: null,
  });

  const runtime = Object.freeze({
    version: "1",
    async queryLogs(params) {
      if (!hostIs(EDUAIPLAT_HOST)) return wrongOrigin();
      return query(params);
    },
  });
  Object.defineProperty(root, "__logSearchSkillEduaiplat", {
    value: runtime,
    configurable: true,
    enumerable: false,
    writable: false,
  });
  return { status: "installed", version: runtime.version };
}

/**
 * 一次性源码：一次 browser_evaluate 调用内部完成"搜索 + 逐个 dialog 取详情"，
 * 直接返回聚合后的完整记录数组，不需要额外一轮"读 chunk"往返。
 * 必须把这段函数字符串传给指向 iframe 内部某个元素的 browser_evaluate（例如
 * traceId 输入框），这样它才会在 admin.eduaiplat.com 的执行上下文里跑，才能读到
 * 登录态 token、也才能通过下面的 host 检查；传给外层页面（
 * admin-assistant.eduaiplat.com）会直接返回 wrong_origin。
 *
 * 不复用 installBrowserRuntime.toString()：那个函数体里引用的 eduaiplatQueryMain/
 * normalizeEduaiplatRecord/EDUAIPLAT_HOST 都是模块级的真实闭包引用，字符串化后
 * 会变成函数体里未定义的裸标识符。这里改为直接把 eduaiplatQueryMain 本身序列化，
 * 所有它需要的依赖都通过 __PLACEHOLDER__ 常量显式内联，保证生成的源码自包含。
 */
function buildQuerySource(query) {
  return `async (element) => {
    const __NORMALIZE_EDUAIPLAT_RECORD__ = ${normalizeEduaiplatRecord.toString()};
    const __EDUAIPLAT_API_BASE__ = ${JSON.stringify(EDUAIPLAT_API_BASE)};
    const __MAX_SEARCH_ROWS__ = ${JSON.stringify(MAX_SEARCH_ROWS)};
    const __MAX_DETAIL_PAGES_PER_DIALOG__ = ${JSON.stringify(MAX_DETAIL_PAGES_PER_DIALOG)};
    const __MAX_TOTAL_RECORDS__ = ${JSON.stringify(MAX_TOTAL_RECORDS)};
    const __EDUAIPLAT_HOST__ = ${JSON.stringify(EDUAIPLAT_HOST)};
    const hostname = String(window.location?.hostname ?? "").toLowerCase();
    if (hostname !== __EDUAIPLAT_HOST__) {
      return {
        status: "wrong_origin",
        error: \`expected \${__EDUAIPLAT_HOST__}, got \${hostname || "unknown"} — make sure browser_evaluate runs against an element inside the iframe, not the outer admin-assistant.eduaiplat.com page\`,
        records: [],
        pagination: null,
      };
    }
    const __query = (${eduaiplatQueryMain.toString()})();
    return __query(${JSON.stringify(query)});
  }`;
}

function main(argv) {
  const emitIndex = argv.indexOf("--emit");
  if (emitIndex === -1 || argv[emitIndex + 1] !== "query") {
    process.stderr.write("Usage: node eduaiplat-browser-evaluate.cjs --emit query --trace <traceId> --date <YYYY-MM-DD> [--end-date <YYYY-MM-DD>] [--request-id <id>] [--device-id <id>] [--page-size <1-200>]\n");
    return 2;
  }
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
  if (!traceId || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate) || endDate < date) {
    process.stderr.write("Usage: node eduaiplat-browser-evaluate.cjs --emit query --trace <traceId> --date <YYYY-MM-DD> [--end-date <YYYY-MM-DD>] [--request-id <id>] [--device-id <id>] [--page-size <1-200>]\n");
    return 2;
  }
  const pageSize = pageSizeRaw === undefined ? undefined : Number(pageSizeRaw);
  if (pageSize !== undefined && (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > MAX_SEARCH_ROWS)) {
    process.stderr.write(`page-size must be an integer between 1 and ${MAX_SEARCH_ROWS}\n`);
    return 2;
  }
  const query = { traceId, date, endDate };
  if (requestId) query.requestId = requestId;
  if (deviceId) query.deviceId = deviceId;
  if (pageSize !== undefined) query.pageSize = pageSize;
  process.stdout.write(buildQuerySource(query));
  return 0;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    normalizeEduaiplatRecord,
    eduaiplatQueryMain,
    installBrowserRuntime,
    buildQuerySource,
    EDUAIPLAT_HOST,
    EDUAIPLAT_API_BASE,
    MAX_SEARCH_ROWS,
    MAX_DETAIL_PAGES_PER_DIALOG,
    MAX_TOTAL_RECORDS,
  };

  if (require.main === module) {
    process.exitCode = main(process.argv.slice(2));
  }
} else {
  installBrowserRuntime(globalThis);
}
