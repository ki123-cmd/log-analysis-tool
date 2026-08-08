/**
 * insert_embedded_bitable.cjs — 在文档中插入嵌入多维表格 (block_type=18, bitable)
 *
 * ⚠️ i讯飞实例下 bitable block_type=18（与公开 Lark 文档标的 17 不一致 — 17 已废弃，
 *    任何 payload 创建都报 1770001）。详见 references/docx-block-types.md。
 *
 * 嵌入 bitable 是「引用块」：文档背后维护一个隐藏的多维表格容器文件 (app)，
 * 每个嵌入块占其中一个 table。同文档多次嵌入会共享同一 app_token，
 * table_id 不同。
 *
 * 创建必填字段：view_type（1=Grid 数据表 / 2=Kanban 看板，不传或空对象均报 1770001）。
 *
 * ENV:
 *   DOC_ID            必需
 *   VIEW_TYPE         可选 视图类型 1=Grid（默认）/ 2=Kanban
 *   BLOCK_ID          可选 父块 ID，默认 DOC_ID（插入到文档根）
 *   INDEX             可选 在父块 children 中的位置，默认 -1（追加到末尾）
 *   AFTER_BLOCK_ID    可选 高阶：插入到指定块之后（自动算 parent_id 和 index+1，覆盖 BLOCK_ID/INDEX）
 *   IFLYTEK_AUTH_MODE 可选 tenant / user / auto
 *
 * 输出：
 *   {
 *     block_id, raw_token,
 *     app_token,            // 已拆解的容器 token，直接传给 scripts/bitable/* 的 APP_TOKEN
 *     table_id,             // table id，直接传给 scripts/bitable/* 的 TABLE_ID
 *     document_id, parent_id, index_used,
 *     hints: { ... }        // 列出后续 fields/records 命令
 *   }
 *
 * 修改/删除注意：
 *   - 不支持 update_block / batch_update_blocks 改 view_type（schema 无此操作，实测 1770001）
 *   - 字段/记录走 scripts/bitable/*（用拆解后的 app_token + table_id）
 *   - delete_block_by_id 删 block 后，底层 table 会被同步删除（与 sheet 不对称）
 */
const {
  createClient,
  getCallOptionsForMode,
  getRevision,
  paginateAll,
  sleep,
  writeError,
  writeOutput,
} = require('../lib/client.cjs');

const client = createClient();
const userOpt = getCallOptionsForMode();

// 与 scripts/bitable/create_app.cjs 同款清理：i讯飞实例下嵌入 bitable 新建 table 时
// 自带数条 fields:{} 空记录，对调用方造成 total 数字困惑，统一在创建后清理。
async function cleanBitableEmptyRecords(appToken, tableId) {
  try {
    const recRes = await client.bitable.v1.appTableRecord.search({
      path: { app_token: appToken, table_id: tableId },
      data: { page_size: 100 },
    }, userOpt);
    const emptyIds = (recRes?.data?.items || [])
      .filter((r) => !r.fields || Object.keys(r.fields).length === 0)
      .map((r) => r.record_id);
    if (emptyIds.length === 0) return 0;
    await sleep(200);
    await client.bitable.v1.appTableRecord.batchDelete({
      path: { app_token: appToken, table_id: tableId },
      data: { records: emptyIds },
    }, userOpt);
    return emptyIds.length;
  } catch (e) {
    return { error: e?.response?.data?.msg || e.message };
  }
}

async function resolveAfterBlock(docId, afterBlockId) {
  const all = await paginateAll((pageToken, pageSize) =>
    client.docx.documentBlock.list({
      path: { document_id: docId },
      params: { page_size: pageSize, page_token: pageToken },
    }, userOpt)
  );
  const target = all.find((b) => b.block_id === afterBlockId);
  if (!target) throw new Error(`AFTER_BLOCK_ID ${afterBlockId} 未在文档中找到`);
  const parentId = target.parent_id;
  if (!parentId) throw new Error(`AFTER_BLOCK_ID ${afterBlockId} 无父块`);
  const parent = all.find((b) => b.block_id === parentId);
  const children = parent?.children || [];
  const idx = children.indexOf(afterBlockId);
  if (idx === -1) throw new Error(`AFTER_BLOCK_ID ${afterBlockId} 不在父块 ${parentId} 的 children 中`);
  return { parentId, index: idx + 1 };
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

  const viewType = process.env.VIEW_TYPE ? Number(process.env.VIEW_TYPE) : 1;
  if (viewType !== 1 && viewType !== 2) {
    console.error('ERROR: VIEW_TYPE must be 1 (Grid) or 2 (Kanban)');
    process.exit(1);
  }

  let parentBlockId = process.env.BLOCK_ID || docId;
  let insertIndex = process.env.INDEX != null && process.env.INDEX !== '' ? Number(process.env.INDEX) : -1;
  if (process.env.AFTER_BLOCK_ID) {
    const { parentId, index } = await resolveAfterBlock(docId, process.env.AFTER_BLOCK_ID);
    parentBlockId = parentId;
    insertIndex = index;
  }

  const rev = await getRevision(client, docId, userOpt);
  const res = await client.docx.documentBlockChildren.create({
    path: { document_id: docId, block_id: parentBlockId },
    params: { document_revision_id: rev },
    data: {
      children: [{ block_type: 18, bitable: { view_type: viewType } }],
      index: insertIndex,
    },
  }, userOpt);

  const created = res?.data?.children?.[0];
  const rawToken = created?.bitable?.token;
  const parts = splitEmbeddedToken(rawToken);
  const appToken = parts?.container || null;
  const tableId = parts?.inner || null;

  // 创建后自动清理 i讯飞实例附带的空记录（对齐 create_app.cjs 的行为契约）
  let cleanedEmptyRecords = 0;
  let cleanEmptyRecordsError;
  if (appToken && tableId) {
    await sleep(200);
    const cleanResult = await cleanBitableEmptyRecords(appToken, tableId);
    if (typeof cleanResult === 'number') cleanedEmptyRecords = cleanResult;
    else cleanEmptyRecordsError = cleanResult.error;
  }

  const out = {
    block_id: created?.block_id,
    raw_token: rawToken,
    app_token: appToken,
    table_id: tableId,
    document_id: docId,
    parent_id: parentBlockId,
    index_used: insertIndex,
    view_type: viewType,
    cleaned_empty_records: cleanedEmptyRecords,
  };
  if (cleanEmptyRecordsError) out.clean_empty_records_error = cleanEmptyRecordsError;
  if (appToken && tableId) {
    out.hints = {
      list_fields: `APP_TOKEN='${appToken}' TABLE_ID='${tableId}' node scripts/bitable/list_fields.cjs`,
      search_records: `APP_TOKEN='${appToken}' TABLE_ID='${tableId}' node scripts/bitable/search_records.cjs`,
      add_record: `APP_TOKEN='${appToken}' TABLE_ID='${tableId}' node scripts/bitable/create_record.cjs <<'EOF'\n{"fields":{"列名":"值"}}\nEOF`,
      delete_block_warning: '删此 block 会同步删除底层 table（与 sheet 不对称）',
    };
  }
  writeOutput(out);
}

main().catch(writeError);
