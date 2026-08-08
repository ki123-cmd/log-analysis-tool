/**
 * read_embedded_bitable.cjs — 读取文档中嵌入多维表格 (block_type=18) 的记录
 *
 * 自动完成：定位 bitable block → 拆解复合 token → 调 appTableRecord.search
 *
 * 定位 block 的三种方式（按优先级）：
 *   BLOCK_ID  — 精确指定 bitable block_id
 *   NTH       — 文档中第 N 个 bitable block（从 1 开始；N=1 即首个）
 *   默认      — 自动取文档中第 1 个 bitable block
 *
 * ENV:
 *   DOC_ID            必需
 *   BLOCK_ID          可选 bitable block 的 block_id
 *   NTH               可选 文档中第 N 个 bitable 块，默认 1
 *   IFLYTEK_AUTH_MODE 可选 tenant / user / auto
 *
 * STDIN / INPUT_JSON（可选）：search_records 入参，直接透传给 appTableRecord.search
 *   { "view_id": "vewXXX", "field_names": ["a","b"], "sort": [...], "filter": {...} }
 *
 * 输出：
 *   {
 *     block_id, app_token, table_id,
 *     fields: [ ... ],        // 同时返回字段定义，省一次调用
 *     records: [ ... ],       // search 结果原样
 *     has_more, page_token, total
 *   }
 */
const fs = require('fs');
const {
  createClient,
  getCallOptionsForMode,
  paginateAll,
  writeError,
  writeOutput,
} = require('../lib/client.cjs');

const client = createClient();
const userOpt = getCallOptionsForMode();

// search_records 入参全为可选，stdin 无内容时直接传空对象 — 不复用 readJsonInput（其在 stdin 空时强制 exit）
function readOptionalJsonInput() {
  if (process.env.INPUT_JSON) {
    return JSON.parse(fs.readFileSync(process.env.INPUT_JSON, 'utf-8'));
  }
  try {
    const raw = fs.readFileSync(0, 'utf-8');
    if (raw.trim()) return JSON.parse(raw);
  } catch {}
  return {};
}

function splitEmbeddedToken(rawToken) {
  if (typeof rawToken !== 'string' || !rawToken.includes('_')) return null;
  const idx = rawToken.lastIndexOf('_');
  const head = rawToken.slice(0, idx);
  const tail = rawToken.slice(idx + 1);
  if (!head || !tail) return null;
  return { container: head, inner: tail };
}

async function main() {
  const docId = process.env.DOC_ID;
  if (!docId) { console.error('ERROR: DOC_ID required'); process.exit(1); }

  const all = await paginateAll((pageToken, pageSize) =>
    client.docx.documentBlock.list({
      path: { document_id: docId },
      params: { page_size: pageSize, page_token: pageToken },
    }, userOpt)
  );

  const bitableBlocks = all.filter((b) => b.block_type === 18);
  if (bitableBlocks.length === 0) {
    console.error(JSON.stringify({ error: '文档中未找到嵌入 bitable block (block_type=18)', doc_id: docId }));
    process.exit(1);
  }

  let target;
  if (process.env.BLOCK_ID) {
    target = bitableBlocks.find((b) => b.block_id === process.env.BLOCK_ID);
    if (!target) {
      console.error(JSON.stringify({
        error: `BLOCK_ID ${process.env.BLOCK_ID} 不是文档中的 bitable block`,
        candidates: bitableBlocks.map((b) => b.block_id),
      }));
      process.exit(1);
    }
  } else {
    const nth = process.env.NTH ? Number(process.env.NTH) : 1;
    if (!Number.isInteger(nth) || nth < 1 || nth > bitableBlocks.length) {
      console.error(JSON.stringify({
        error: `NTH=${process.env.NTH} 越界`,
        bitable_block_count: bitableBlocks.length,
      }));
      process.exit(1);
    }
    target = bitableBlocks[nth - 1];
  }

  const parts = splitEmbeddedToken(target.bitable?.token);
  if (!parts) {
    console.error(JSON.stringify({ error: '复合 token 拆解失败', raw_token: target.bitable?.token }));
    process.exit(1);
  }
  const appToken = parts.container;
  const tableId = parts.inner;

  const searchInput = readOptionalJsonInput();
  // fields 拉一次，作为读取上下文（轻量调用，对 Agent 后续生成 filter 有帮助）
  const fieldsRes = await client.bitable.v1.appTableField.list({
    path: { app_token: appToken, table_id: tableId },
    params: { page_size: 100 },
  }, userOpt);
  const fields = fieldsRes?.data?.items || [];

  const recordsRes = await client.bitable.v1.appTableRecord.search({
    path: { app_token: appToken, table_id: tableId },
    data: searchInput,
  }, userOpt);

  writeOutput({
    block_id: target.block_id,
    app_token: appToken,
    table_id: tableId,
    fields,
    records: recordsRes?.data?.items || [],
    has_more: recordsRes?.data?.has_more || false,
    page_token: recordsRes?.data?.page_token || null,
    total: recordsRes?.data?.total ?? null,
  });
}

main().catch(writeError);
