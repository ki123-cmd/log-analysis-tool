"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const logic = require("../scripts/browser-evaluate.cjs");

const fixture = (name) =>
  JSON.parse(
    fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8"),
  );

test("trace extraction preserves order, evidence, and confidence", () => {
  const input = fixture("tpd-multiple-traces.json");
  const candidates = logic.extractTraceCandidates(input.sources);
  assert.deepEqual(
    candidates.map((item) => item.value),
    [
      "tencentyun@11111111-1111-1111-1111-111111111111",
      "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      "54gh813j-2359-4208-84e3-j3i136929gg8",
    ],
  );
  assert.equal(candidates[0].evidence.length, 2);
  assert.equal(candidates[1].confidence, "candidate");
  assert.equal(candidates[2].confidence, "high");
});

test("trace extraction rejects uppercase and embedded values", () => {
  const candidates = logic.extractTraceCandidates([
    {
      name: "description",
      text:
        "tencentyun@ZZZZZZZZ-1234-1234-1234-123456789ABC " +
        "prefix12345678-1234-1234-1234-123456789abcsuffix",
    },
  ]);
  assert.deepEqual(candidates, []);
});

test("time extraction ignores unlabeled timestamps and keeps source priority", () => {
  const input = fixture("tpd-multiple-traces.json");
  input.sources.push({
    name: "remark_list:1",
    text: "备注创建于 2026-07-19 10:20:30，但没有故障时间标签",
  });
  const traces = logic.extractTraceCandidates(input.sources);
  const times = logic.extractTimeCandidates(
    input.sources,
    traces,
    input.structuredIssueTime,
    input.issueCreatedAt,
  );
  assert.equal(times.length, 3);
  assert.equal(times[0].value, "2026-07-16 15:30:00");
  assert.equal(times[0].source, "description");
  assert.equal(times[1].value, "2026-07-17 09:05:00");
  assert.equal(times[1].yearInferred, true);
  assert.deepEqual(times[1].associatedTraceIds, [
    "tencentyun@11111111-1111-1111-1111-111111111111",
    "54gh813j-2359-4208-84e3-j3i136929gg8",
  ]);
  assert.equal(times[2].source, "tpd_field");
});

test("time extraction accepts a labeled date without a clock time", () => {
  // 工单常写"故障时间：2026-07-13"这类纯日期。缺时刻时仍须产出候选，
  // 否则单日查询失去结构化日期，只能盲试多个日期（回归 51340 的卡点）。
  const sources = [
    { name: "description", text: "故障时间：2026-07-13，英语生词本无法识别。" },
  ];
  const times = logic.extractTimeCandidates(sources, [], "", "2026-07-17 10:00:00");
  assert.equal(times.length, 1);
  assert.equal(times[0].value, "2026-07-13");
  assert.equal(times[0].precision, "day");
  assert.equal(times[0].label, "故障时间");
  assert.equal(times[0].source, "description");
});

test("time extraction still parses full timestamps with clock precision", () => {
  const sources = [
    { name: "description", text: "故障时间：2026年7月16日15:30:45" },
  ];
  const times = logic.extractTimeCandidates(sources, [], "", "2026-07-16 16:00:00");
  assert.equal(times.length, 1);
  assert.equal(times[0].value, "2026-07-16 15:30:45");
  assert.equal(times[0].precision, "second");
});

test("query plan maps multiple traces to one date without a cross product", () => {
  const traces = [
    { value: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", confidence: "high" },
    { value: "11111111-2222-3333-4444-555555555555", confidence: "high" },
  ];
  const plan = logic.buildQueryPlan(traces, [
    {
      value: "2026-07-20 10:00:00",
      priority: 1,
      source: "description",
      associatedTraceIds: [],
    },
  ]);
  assert.equal(plan.status, "ready");
  assert.deepEqual(plan.pairs, [
    { traceId: traces[0].value, date: "2026-07-20" },
    { traceId: traces[1].value, date: "2026-07-20" },
  ]);
});

test("query plan blocks ambiguous many-to-many combinations", () => {
  const traces = [
    { value: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", confidence: "high" },
    { value: "11111111-2222-3333-4444-555555555555", confidence: "high" },
  ];
  const times = ["2026-07-20", "2026-07-21"].map((value, index) => ({
    value,
    priority: index + 1,
    source: index ? "main_remark" : "description",
    associatedTraceIds: [],
  }));
  const plan = logic.buildQueryPlan(traces, times);
  assert.equal(plan.status, "needs_confirmation");
  assert.deepEqual(plan.pairs, []);
  assert.equal(plan.matrix.length, 2);
  assert.equal(plan.matrix[0].candidateDates.length, 2);
});

test("query plan accepts explicit one-to-one trace/date relationships", () => {
  const traces = [
    { value: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", confidence: "high" },
    { value: "11111111-2222-3333-4444-555555555555", confidence: "high" },
  ];
  const plan = logic.buildQueryPlan(traces, [
    {
      value: "2026-07-20",
      priority: 1,
      source: "description",
      associatedTraceIds: [traces[0].value],
    },
    {
      value: "2026-07-21",
      priority: 2,
      source: "main_remark",
      associatedTraceIds: [traces[1].value],
    },
  ]);
  assert.equal(plan.status, "ready");
  assert.deepEqual(plan.pairs, [
    { traceId: traces[0].value, date: "2026-07-20" },
    { traceId: traces[1].value, date: "2026-07-21" },
  ]);
});

test("query plan uses lower-priority dates only after no_logs for one trace", () => {
  const trace = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  const plan = logic.buildQueryPlan(
    [{ value: trace, confidence: "high" }],
    [
      { value: "2026-07-20", priority: 1, source: "description", associatedTraceIds: [] },
      { value: "2026-07-21", priority: 2, source: "main_remark", associatedTraceIds: [] },
    ],
  );
  assert.equal(plan.status, "ready");
  assert.deepEqual(plan.pairs, [{ traceId: trace, date: "2026-07-20" }]);
  assert.deepEqual(plan.fallbackPairs, [
    { traceId: trace, date: "2026-07-21", onlyAfter: "no_logs" },
  ]);
});

test("timestamp formatting requires an explicit unit and fixed timezone", () => {
  const milliseconds = Date.UTC(2026, 6, 15, 2, 21, 19, 728);
  assert.equal(
    logic.formatTimestamp(milliseconds, "milliseconds"),
    "2026-07-15 10:21:19.728",
  );
  assert.throws(() => logic.formatTimestamp(milliseconds, "unknown"));
});

test("Baize normalization uses header names and de-duplicates promoted fields", () => {
  const input = fixture("baize-reordered.json");
  const record = logic.normalizeBaizeRecord(input.raw, 2, 7);
  assert.equal(record.level, "error");
  assert.equal(record.logDetail, "synthetic log detail");
  assert.equal(
    record.responseBody,
    "{\"code\":500,\"message\":\"synthetic failure\"}",
  );
  assert.equal(record.traceId, input.raw.traceID);
  // 已提升到顶层的字段不在 raw 内重复，避免大字段序列化两遍
  assert.equal(record.raw.log_detail, undefined);
  assert.equal(record.raw.response_body, undefined);
  assert.equal(record.raw.errorInfo, undefined);
  // 未提升的页面独有字段仍完整保留
  assert.deepEqual(record.raw, { "机房": "sh-01" });
  assert.deepEqual(record.source, { page: 2, row: 7 });
});

test("emitted browser functions are syntactically valid", () => {
  const tpdSource = logic.buildTpdEvaluateSource();
  const baizeSource = logic.buildBaizeEvaluateSource();
  const installSource = logic.buildBaizeInstallSource();
  const callSource = logic.buildBaizeCallSource({
    traceId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    date: "2026-07-18",
    endDate: "2026-07-18",
  });
  const chunkSource = logic.buildBaizeChunkSource({
    queryId: "baize-1",
    cursor: 0,
    maxChars: 40000,
  });
  assert.doesNotThrow(() => new Function(`return (${tpdSource})`));
  assert.doesNotThrow(() => new Function(`return (${baizeSource})`));
  assert.doesNotThrow(() => new Function(`return (${installSource})`));
  assert.doesNotThrow(() => new Function(`return (${callSource})`));
  assert.doesNotThrow(() => new Function(`return (${chunkSource})`));
});

test("the script installs directly in a browser context without CommonJS globals", () => {
  const source = fs.readFileSync(
    path.join(__dirname, "..", "scripts", "browser-evaluate.cjs"),
    "utf8",
  );
  const sandbox = { location: { hostname: "tpd.changyan.cn" } };

  assert.doesNotThrow(() => vm.runInNewContext(source, sandbox));
  assert.equal(sandbox.__tpdLogSkill.version, "1");
  assert.equal(typeof sandbox.__tpdLogSkill.extractTpd, "function");
  assert.equal(typeof sandbox.__tpdLogSkill.queryBaize, "function");
  assert.equal(typeof sandbox.__tpdLogSkill.readBaizeChunk, "function");
});

test("browser runtime rejects calls on the wrong origin", () => {
  const root = { location: { hostname: "example.invalid" } };
  const installed = logic.installBrowserRuntime(root);

  assert.deepEqual(installed, { status: "installed", version: "1" });
  assert.equal(root.__tpdLogSkill.extractTpd().status, "wrong_origin");
  assert.equal(root.__tpdLogSkill.queryBaize({}).status, "wrong_origin");
  assert.equal(root.__tpdLogSkill.readBaizeChunk({}).status, "wrong_origin");
});

test("install parks the query closure and the tiny caller reuses it", () => {
  const oldWindow = global.window;
  global.window = {};
  try {
    // Before install, the caller must self-report so the agent re-installs.
    const callBefore = new Function(
      `return (${logic.buildBaizeCallSource({
        traceId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
        date: "2026-07-18",
        endDate: "2026-07-18",
      })})`,
    )();
    assert.equal(callBefore().status, "not_installed");

    // Installing defines window.__tpdBaizeQuery without running a query.
    const install = new Function(
      `return (${logic.buildBaizeInstallSource()})`,
    )();
    const installResult = install();
    assert.equal(installResult.status, "installed");
    assert.equal(typeof global.window.__tpdBaizeQuery, "function");

    // The caller now invokes the parked closure; without a real executeToken
    // (no performance API here) it should surface auth_required, proving the
    // query condition was inlined and the closure executed.
    global.performance = { getEntriesByType: () => [] };
    const callAfter = new Function(
      `return (${logic.buildBaizeCallSource({
        traceId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
        date: "2026-07-18",
        endDate: "2026-07-18",
      })})`,
    )();
    return Promise.resolve(callAfter()).then((result) => {
      assert.equal(result.status, "auth_required");
    });
  } finally {
    global.window = oldWindow;
    delete global.performance;
  }
});

test("Baize API keeps full records in-page and exposes bounded cursor chunks", async () => {
  const previous = {
    window: global.window,
    location: global.location,
    performance: global.performance,
    fetch: global.fetch,
    runtime: global.__tpdLogSkill,
    query: global.__tpdBaizeQuery,
  };
  const traceId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  const valuesFor = (index) => {
    const values = {
      start_time: `2026-07-20 10:00:0${index}.000`,
      traceId,
      data_request_body_fieldN: `detail-${index}-${"x".repeat(120)}`,
      data_response_body_fieldN: `response-${index}-${"y".repeat(120)}`,
      log_type: "test-service",
      payload_requestUrl: "https://example.invalid/test",
      payload_success: index === 2 ? "0" : "1",
      success_state: index === 2 ? "失败" : "成功",
      payload_ext_error_info: index === 2 ? "synthetic error" : "",
      payload_spanTime: String(index * 10),
    };
    return logic.BAIZE_COLS.map((alias) => values[alias] ?? "");
  };

  global.window = {};
  global.location = {
    href: "https://baize.changyan.com/shareDashboard/test",
    hostname: "baize.changyan.com",
  };
  global.performance = {
    getEntriesByType: () => [
      {
        name:
          "https://baize.example.invalid/api/v1/shares/execute?" +
          "executeToken=synthetic-token",
      },
    ],
  };
  global.fetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    const pageNo = body.pageInfo.pageNo;
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          success: true,
          data: {
            pageInfo: { total: 3 },
            rows: pageNo === 1 ? [valuesFor(1), valuesFor(2)] : [valuesFor(3)],
          },
        };
      },
    };
  };

  try {
    logic.installBrowserRuntime(globalThis);
    const manifest = await global.__tpdLogSkill.queryBaize({
      traceId,
      date: "2026-07-20",
      endDate: "2026-07-20",
      pageSize: 2,
    });
    assert.equal(manifest.status, "success");
    assert.equal(manifest.summary.cachedRecords, 3);
    assert.equal(manifest.pagination.complete, true);
    assert.equal(manifest.records, undefined);
    assert.match(manifest.queryId, /^baize-/);

    const collected = [];
    let cursor = 0;
    let complete = false;
    while (!complete) {
      const chunk = global.__tpdLogSkill.readBaizeChunk({
        queryId: manifest.queryId,
        cursor,
        maxChars: 700,
      });
      assert.equal(chunk.status, "success");
      assert.ok(chunk.nextCursor > cursor);
      assert.ok(chunk.returnedChars <= 700 || chunk.oversizedRecord);
      collected.push(...chunk.records);
      cursor = chunk.nextCursor;
      complete = chunk.complete;
    }
    assert.equal(collected.length, 3);
    assert.equal(collected[1].level, "error");
    assert.match(collected[0].logDetail, /detail-1/);
  } finally {
    delete global.__tpdLogSkill;
    delete global.__tpdBaizeQuery;
    if (previous.runtime !== undefined) {
      global.__tpdLogSkill = previous.runtime;
    }
    if (previous.query !== undefined) {
      global.__tpdBaizeQuery = previous.query;
    }
    global.window = previous.window;
    global.location = previous.location;
    global.performance = previous.performance;
    global.fetch = previous.fetch;
  }
});

test("Baize API marks a row-count mismatch as truncated", async () => {
  const previous = {
    window: global.window,
    performance: global.performance,
    fetch: global.fetch,
  };
  const traceId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  global.window = {};
  global.performance = {
    getEntriesByType: () => [
      {
        name:
          "https://baize.example.invalid/api/v1/shares/execute?" +
          "executeToken=synthetic-token",
      },
    ],
  };
  global.fetch = async () => ({
    ok: true,
    status: 200,
    async json() {
      return {
        success: true,
        data: {
          pageInfo: { total: 2 },
          rows: [logic.BAIZE_COLS.map(() => "")],
        },
      };
    },
  });
  try {
    const install = new Function(
      `return (${logic.buildBaizeInstallSource()})`,
    )();
    install();
    const query = new Function(
      `return (${logic.buildBaizeCallSource({
        traceId,
        date: "2026-07-20",
        endDate: "2026-07-20",
      })})`,
    )();
    const result = await query();
    assert.equal(result.status, "truncated");
    assert.equal(result.pagination.complete, false);
    assert.match(result.error, /row count mismatch/);
    assert.equal(result.summary.cachedRecords, 1);
  } finally {
    global.window = previous.window;
    global.performance = previous.performance;
    global.fetch = previous.fetch;
  }
});

test("emitted TPD function fetches same-origin data without returning token", async () => {
  const previous = {
    location: global.location,
    localStorage: global.localStorage,
    fetch: global.fetch,
    runtime: global.__tpdLogSkill,
    query: global.__tpdBaizeQuery,
  };
  const secret = "synthetic-secret-token";
  global.location = {
    href: "https://tpd.example.invalid/detail?id=51488",
    hostname: "tpd.changyan.cn",
  };
  global.localStorage = {
    getItem(key) {
      return key === "Access-Token" ? JSON.stringify(secret) : null;
    },
  };
  global.fetch = async (url, options) => {
    assert.equal(options.headers.token, secret);
    if (String(url).includes("/onlineIssues/info/")) {
      return {
        ok: true,
        status: 200,
        async json() {
          return {
            data: {
              onlineIssueNo: "OI-TEST-001",
              description:
                "故障时间：2026年7月20日10:00，traceId tencentyun@00000000-0000-0000-0000-000000000001",
              remark: "",
              issueTime: "2026-07-20 10:00:00",
              createTime: "2026-07-20 11:00:00",
              attachmentList: [],
            },
          };
        },
      };
    }
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          data: [
            {
              remark:
                "traceId：54gh813j-2359-4208-84e3-j3i136929gg8",
              attachmentList: [],
            },
          ],
        };
      },
    };
  };
  try {
    const evaluate = new Function(
      `return (${logic.buildTpdEvaluateSource()})`,
    )();
    const result = await evaluate();
    assert.equal(result.status, "success");
    assert.equal(result.issueId, "51488");
    assert.equal(result.queryPlan.status, "ready");
    assert.deepEqual(
      result.traceCandidates.map((item) => item.value),
      [
        "tencentyun@00000000-0000-0000-0000-000000000001",
        "54gh813j-2359-4208-84e3-j3i136929gg8",
      ],
    );
    assert.ok(!JSON.stringify(result).includes(secret));
    // texts 块保留三类文本原文，供分析/流转步骤使用；不再回传整份 infoData。
    assert.equal(typeof result.texts.description, "string");
    assert.ok(result.texts.description.includes("故障时间"));
    assert.equal(result.texts.remarkList.length, 1);
    assert.equal(
      result.texts.remarkList[0].text,
      "traceId：54gh813j-2359-4208-84e3-j3i136929gg8",
    );
    // 旧的整份 infoData 转储已移除，避免结构化字段被重复回传。
    assert.equal(result.raw, undefined);

    logic.installBrowserRuntime(globalThis);
    const directResult = await global.__tpdLogSkill.extractTpd();
    assert.equal(directResult.status, "success");
    assert.equal(directResult.issueId, "51488");
    assert.ok(!JSON.stringify(directResult).includes(secret));
  } finally {
    delete global.__tpdLogSkill;
    delete global.__tpdBaizeQuery;
    if (previous.runtime !== undefined) {
      global.__tpdLogSkill = previous.runtime;
    }
    if (previous.query !== undefined) {
      global.__tpdBaizeQuery = previous.query;
    }
    global.location = previous.location;
    global.localStorage = previous.localStorage;
    global.fetch = previous.fetch;
  }
});

function cell(text) {
  return { textContent: text };
}

function row(values) {
  return {
    querySelectorAll(selector) {
      return selector === "td" ? values.map(cell) : [];
    },
  };
}

function table(headers, rows) {
  return {
    querySelectorAll(selector) {
      if (selector === "th") return headers.map(cell);
      if (selector === "tbody tr") return rows;
      return [];
    },
  };
}

test("emitted Baize function reads a split header/body table and pagination", () => {
  const headers = [
    "执行结果",
    "response_body",
    "traceID",
    "请求耗时(ms)",
    "服务名称",
    "请求开始时间",
    "状态码",
    "log_detail",
    "errorInfo",
    "请求URL",
  ];
  const values = [
    "失败",
    "{\"code\":500}",
    "tencentyun@00000000-0000-0000-0000-000000000001",
    "321",
    "test-service",
    "2026-07-20 10:00:00.123",
    "0",
    "full detail",
    "full error",
    "https://example.invalid/test",
  ];
  const oldDocument = global.document;
  const oldLocation = global.location;
  global.location = { href: "https://baize.example.invalid/dashboard" };
  global.document = {
    body: { innerText: "共 150 条" },
    querySelectorAll(selector) {
      if (selector === "table") {
        return [table(headers, []), table([], [row(values)])];
      }
      if (selector === ".ant-pagination-item") {
        return [cell("1"), cell("2")];
      }
      return [];
    },
    querySelector(selector) {
      if (selector === ".ant-pagination-item-active") return cell("1");
      return null;
    },
  };
  try {
    const evaluate = new Function(
      `return (${logic.buildBaizeEvaluateSource()})`,
    )();
    const result = evaluate();
    assert.equal(result.status, "success");
    assert.equal(result.records[0].responseBody, "{\"code\":500}");
    assert.deepEqual(result.pagination, {
      total: 150,
      currentPage: 1,
      pageCount: 2,
      complete: false,
    });
  } finally {
    global.document = oldDocument;
    global.location = oldLocation;
  }
});

test("emitted Baize function distinguishes No Data", () => {
  const oldDocument = global.document;
  const oldLocation = global.location;
  global.location = { href: "https://baize.example.invalid/dashboard" };
  global.document = {
    body: { innerText: "No Data" },
    querySelectorAll() {
      return [];
    },
    querySelector() {
      return null;
    },
  };
  try {
    const evaluate = new Function(
      `return (${logic.buildBaizeEvaluateSource()})`,
    )();
    assert.equal(evaluate().status, "no_logs");
  } finally {
    global.document = oldDocument;
    global.location = oldLocation;
  }
});
