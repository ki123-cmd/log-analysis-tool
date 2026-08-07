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

test("Baize normalization uses header names, redacts tokens, and de-duplicates promoted fields", () => {
  const input = fixture("baize-reordered.json");
  const record = logic.normalizeBaizeRecord(input.raw, 2, 7);
  assert.equal(record.level, "error");
  assert.equal(record.logDetail, "synthetic log detail");
  assert.equal(
    record.responseBody,
    "{\"code\":500,\"message\":\"synthetic failure\"}",
  );
  assert.equal(record.traceId, input.raw.traceID);
  assert.equal(record.raw.log_detail, undefined);
  assert.equal(record.raw.response_body, undefined);
  assert.deepEqual(record.raw, { "机房": "sh-01" });
  assert.deepEqual(record.source, { page: 2, row: 7 });
});

test("normalization redacts JWT-shaped tokens inside logDetail", () => {
  const record = logic.normalizeBaizeRecord(
    {
      log_detail: "authorization header: eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dGhpc2lzYXNpZ25hdHVyZQ",
      response_body: "",
      状态码: "1",
      执行结果: "成功",
    },
    1,
    1,
  );
  assert.doesNotMatch(record.logDetail, /eyJhbGciOiJIUzI1NiJ9/);
  assert.match(record.logDetail, /\[REDACTED_JWT\]/);
});

test("normalization strips OCR coordinate fields from responseBody JSON", () => {
  const record = logic.normalizeBaizeRecord(
    {
      log_detail: "",
      response_body: JSON.stringify({
        text: "hello",
        coord: [1, 2, 3, 4],
        nested: { coords_center: [5, 6], keep: "yes" },
      }),
      状态码: "1",
      执行结果: "成功",
    },
    1,
    1,
  );
  const parsed = JSON.parse(record.responseBody);
  assert.equal(parsed.coord, undefined);
  assert.equal(parsed.nested.coords_center, undefined);
  assert.equal(parsed.nested.keep, "yes");
});

test("emitted browser functions are syntactically valid", () => {
  const querySource = logic.buildQuerySource({
    traceId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    date: "2026-07-18",
    endDate: "2026-07-18",
  });
  const chunkSource = logic.buildChunkSource({ queryId: "logsearch-1", cursor: 0, maxChars: 40000 });
  assert.doesNotThrow(() => new Function(`return (${querySource})`));
  assert.doesNotThrow(() => new Function(`return (${chunkSource})`));
});

test("the emitted query source bundles the first chunk in the same call", async () => {
  const traceId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  const rowFor = (index) => {
    const values = {
      start_time: `2026-07-20 10:00:0${index}.000`,
      traceId,
      log_type: "test-service",
      payload_success: "1",
      success_state: "成功",
    };
    return logic.BAIZE_COLS.map((alias) => values[alias] ?? "");
  };
  const previous = { window: global.window, performance: global.performance, fetch: global.fetch };
  global.window = {};
  global.performance = {
    getEntriesByType: () => [
      { name: "https://baize.changyan.com/api/v1/shares/execute?executeToken=synthetic-token" },
    ],
  };
  global.fetch = async () => ({
    ok: true,
    status: 200,
    async json() {
      return { success: true, data: { pageInfo: { total: 2 }, rows: [rowFor(1), rowFor(2)] } };
    },
  });
  try {
    const querySource = logic.buildQuerySource({ traceId, date: "2026-07-20" });
    const evaluate = new Function(`return (${querySource})`)();
    const manifest = await evaluate();
    assert.equal(manifest.status, "success");
    assert.equal(manifest.summary.cachedRecords, 2);
    assert.ok(manifest.firstChunk, "expected firstChunk to be bundled into the query response");
    assert.equal(manifest.firstChunk.status, "success");
    assert.equal(manifest.firstChunk.complete, true);
    assert.equal(manifest.firstChunk.records.length, 2);
  } finally {
    global.window = previous.window;
    global.performance = previous.performance;
    global.fetch = previous.fetch;
  }
});

test("the emitted query source skips the chunk read when there are no records", async () => {
  const previous = { window: global.window, performance: global.performance, fetch: global.fetch };
  global.window = {};
  global.performance = {
    getEntriesByType: () => [
      { name: "https://baize.changyan.com/api/v1/shares/execute?executeToken=synthetic-token" },
    ],
  };
  global.fetch = async () => ({
    ok: true,
    status: 200,
    async json() {
      return { success: true, data: { pageInfo: { total: 0 }, rows: [] } };
    },
  });
  try {
    const querySource = logic.buildQuerySource({
      traceId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      date: "2026-07-20",
    });
    const evaluate = new Function(`return (${querySource})`)();
    const manifest = await evaluate();
    assert.equal(manifest.status, "no_logs");
    assert.equal(manifest.firstChunk, undefined);
  } finally {
    global.window = previous.window;
    global.performance = previous.performance;
    global.fetch = previous.fetch;
  }
});

test("the script installs directly in a browser context without CommonJS globals", () => {
  const source = fs.readFileSync(
    path.join(__dirname, "..", "scripts", "browser-evaluate.cjs"),
    "utf8",
  );
  const sandbox = { location: { hostname: "baize.changyan.com" } };

  assert.doesNotThrow(() => vm.runInNewContext(source, sandbox));
  assert.equal(sandbox.__logSearchSkill.version, "1");
  assert.equal(typeof sandbox.__logSearchSkill.queryLogs, "function");
  assert.equal(typeof sandbox.__logSearchSkill.readChunk, "function");
});

test("browser runtime rejects calls on the wrong origin", async () => {
  const root = { location: { hostname: "example.invalid" } };
  const installed = logic.installBrowserRuntime(root);

  assert.deepEqual(installed, { status: "installed", version: "1" });
  const result = await root.__logSearchSkill.queryLogs({
    traceId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    date: "2026-07-18",
  });
  assert.equal(result.status, "wrong_origin");
});

test("query refuses to run without a traceId and does not touch the network", async () => {
  const root = { location: { hostname: "baize.changyan.com" } };
  logic.installBrowserRuntime(root);

  const missingTraceId = await root.__logSearchSkill.queryLogs({ date: "2026-07-18" });
  assert.equal(missingTraceId.status, "trace_id_required");
  assert.equal(missingTraceId.pagination, null);
});

test("query rejects malformed date ranges before touching the network", async () => {
  const root = { location: { hostname: "baize.changyan.com" } };
  logic.installBrowserRuntime(root);
  const traceId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

  const missingDate = await root.__logSearchSkill.queryLogs({ traceId });
  assert.equal(missingDate.status, "query_error");

  const badOrder = await root.__logSearchSkill.queryLogs({ traceId, date: "2026-07-20", endDate: "2026-07-19" });
  assert.equal(badOrder.status, "query_error");
  assert.match(badOrder.error, /endDate/);
});

// queryLogs (the inner closure baizeQueryMain returns) resolves `performance`
// and `fetch` as bare identifiers, exactly like it will inside a real page via
// browser_evaluate — so tests mock them on the real Node globals rather than on
// a fake `root` object. `location`, by contrast, is only read through the
// injected `root` parameter (see installBrowserRuntime's hostIs), so a plain
// root object is enough for that part.
function withMockedFetch({ total, rowsByPage }, run) {
  const previous = { performance: global.performance, fetch: global.fetch };
  global.performance = {
    getEntriesByType: () => [
      { name: "https://baize.changyan.com/api/v1/shares/execute?executeToken=synthetic-token" },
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
          data: { pageInfo: { total }, rows: rowsByPage(pageNo, body.params) },
        };
      },
    };
  };
  return Promise.resolve(run()).finally(() => {
    global.performance = previous.performance;
    global.fetch = previous.fetch;
  });
}

test("query with traceId sends TRACEID filter and supports multi-day ranges", async () => {
  const traceId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  const rowFor = (index) => {
    const values = {
      start_time: `2026-07-2${index} 10:00:00.000`,
      traceId,
      log_type: "test-service",
      payload_success: index === 2 ? "0" : "1",
      success_state: index === 2 ? "失败" : "成功",
    };
    return logic.BAIZE_COLS.map((alias) => values[alias] ?? "");
  };

  await withMockedFetch(
    {
      total: 3,
      rowsByPage: (pageNo, params) => {
        assert.deepEqual(params.TRACEID, [traceId]);
        assert.deepEqual(params.DATE, ["2026-07-20"]);
        assert.deepEqual(params.END_DATE, ["2026-07-22"]);
        return pageNo === 1 ? [rowFor(0), rowFor(1)] : [rowFor(2)];
      },
    },
    async () => {
      const root = { location: { hostname: "baize.changyan.com" } };
      logic.installBrowserRuntime(root);

      const manifest = await root.__logSearchSkill.queryLogs({
        traceId,
        date: "2026-07-20",
        endDate: "2026-07-22",
        pageSize: 2,
      });
      assert.equal(manifest.status, "success");
      assert.equal(manifest.summary.cachedRecords, 3);
      assert.equal(manifest.summary.byLevel.error, 1);
      assert.equal(manifest.pagination.complete, true);

      const collected = [];
      let cursor = 0;
      let complete = false;
      while (!complete) {
        const chunk = root.__logSearchSkill.readChunk({ queryId: manifest.queryId, cursor, maxChars: 700 });
        assert.equal(chunk.status, "success");
        collected.push(...chunk.records);
        cursor = chunk.nextCursor;
        complete = chunk.complete;
      }
      assert.equal(collected.length, 3);
    },
  );
});

test("query marks totals over 1000 as truncated instead of silently dropping rows", async () => {
  await withMockedFetch(
    { total: 21000, rowsByPage: () => [logic.BAIZE_COLS.map(() => "")] },
    async () => {
      const root = { location: { hostname: "baize.changyan.com" } };
      logic.installBrowserRuntime(root);
      const manifest = await root.__logSearchSkill.queryLogs({
        traceId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
        date: "2026-08-01",
        endDate: "2026-08-06",
        pageSize: 1000,
      });
      assert.equal(manifest.status, "truncated");
      assert.equal(manifest.pagination.complete, false);
      assert.match(manifest.error, /exceeds 1000/);
    },
  );
});

test("query reports no_logs when the API returns zero total", async () => {
  await withMockedFetch({ total: 0, rowsByPage: () => [] }, async () => {
    const root = { location: { hostname: "baize.changyan.com" } };
    logic.installBrowserRuntime(root);
    const manifest = await root.__logSearchSkill.queryLogs({
      traceId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      date: "2026-08-06",
    });
    assert.equal(manifest.status, "no_logs");
    assert.deepEqual(manifest.pagination, { total: 0, currentPage: 1, pageCount: 1, complete: true });
  });
});

test("readChunk reports cache_miss for an unknown queryId", () => {
  const root = { location: { hostname: "baize.changyan.com" } };
  logic.installBrowserRuntime(root);
  const chunk = root.__logSearchSkill.readChunk({ queryId: "does-not-exist", cursor: 0 });
  assert.equal(chunk.status, "cache_miss");
});
