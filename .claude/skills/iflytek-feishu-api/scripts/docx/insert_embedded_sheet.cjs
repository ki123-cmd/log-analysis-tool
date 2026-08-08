/**
 * insert_embedded_sheet.cjs — 在文档中插入嵌入电子表格 (block_type=30, sheet)
 *
 * 嵌入 sheet 是「引用块」：文档背后维护一个隐藏的电子表格容器文件 (spreadsheet)，
 * 每个嵌入块占其中一个 worksheet。同文档多次嵌入会共享同一 spreadsheet_token，
 * sheet_id 不同。
 *
 * 创建必填字段：row_size + column_size（缺一即 1770001，公开 SDK schema 标 optional 但实测必填）。
 *
 * ENV:
 *   DOC_ID            必需
 *   ROW_SIZE          可选 行数，默认 10
 *   COLUMN_SIZE       可选 列数，默认 5
 *   BLOCK_ID          可选 父块 ID，默认 DOC_ID（插入到文档根）
 *   INDEX             可选 在父块 children 中的位置，默认 -1（追加到末尾）
 *   AFTER_BLOCK_ID    可选 高阶：插入到指定块之后（自动算 parent_id 和 index+1，覆盖 BLOCK_ID/INDEX）
 *   IFLYTEK_AUTH_MODE 可选 tenant / user / auto
 *
 * 输出：
 *   {
 *     block_id, raw_token,
 *     spreadsheet_token,    // 已拆解的容器 token，直接传给 scripts/sheet/* 的 SPREADSHEET_TOKEN
 *     sheet_id,             // worksheet id，直接当作 RANGE 中 sheet 部分使用，如 `<sheet_id>!A1:C3`
 *     document_id, parent_id, index_used,
 *     hints: { read, write, query }   // 列出后续读写命令
 *   }
 *
 * 修改/删除注意：
 *   - 不支持 update_block / batch_update_blocks 改 row_size/column_size（schema 无此操作，实测 1770001）
 *   - 数据读写走 scripts/sheet/*（用拆解后的 spreadsheet_token + sheet_id）
 *   - delete_block_by_id 删 block 后，底层 worksheet 仍残留在隐藏 spreadsheet 容器中
 */
const {
  createClient,
  getCallOptionsForMode,
  getRevision,
  paginateAll,
  writeError,
  writeOutput,
} = require('../lib/client.cjs');

const client = createClient();
const userOpt = getCallOptionsForMode();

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

  const rowSize = process.env.ROW_SIZE ? Number(process.env.ROW_SIZE) : 10;
  const columnSize = process.env.COLUMN_SIZE ? Number(process.env.COLUMN_SIZE) : 5;
  if (!Number.isInteger(rowSize) || rowSize <= 0) { console.error('ERROR: ROW_SIZE must be positive integer'); process.exit(1); }
  if (!Number.isInteger(columnSize) || columnSize <= 0) { console.error('ERROR: COLUMN_SIZE must be positive integer'); process.exit(1); }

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
      children: [{ block_type: 30, sheet: { row_size: rowSize, column_size: columnSize } }],
      index: insertIndex,
    },
  }, userOpt);

  const created = res?.data?.children?.[0];
  const rawToken = created?.sheet?.token;
  const parts = splitEmbeddedToken(rawToken);
  const spreadsheetToken = parts?.container || null;
  const sheetId = parts?.inner || null;

  const out = {
    block_id: created?.block_id,
    raw_token: rawToken,
    spreadsheet_token: spreadsheetToken,
    sheet_id: sheetId,
    document_id: docId,
    parent_id: parentBlockId,
    index_used: insertIndex,
    row_size: rowSize,
    column_size: columnSize,
  };
  if (spreadsheetToken && sheetId) {
    out.hints = {
      read: `SPREADSHEET_TOKEN='${spreadsheetToken}' RANGE='${sheetId}!A1:${String.fromCharCode(64 + columnSize)}${rowSize}' node scripts/sheet/read_range.cjs`,
      write: `SPREADSHEET_TOKEN='${spreadsheetToken}' RANGE='${sheetId}!A1:${String.fromCharCode(64 + columnSize)}1' node scripts/sheet/write_range.cjs <<'EOF'\n[[...]]\nEOF`,
      query_sheets: `SPREADSHEET_TOKEN='${spreadsheetToken}' node scripts/sheet/query_sheets.cjs`,
      append: `SPREADSHEET_TOKEN='${spreadsheetToken}' RANGE='${sheetId}!A1:${String.fromCharCode(64 + columnSize)}1' node scripts/sheet/append_range.cjs <<'EOF'\n[[...]]\nEOF`,
      delete_worksheet_warning: '删此 block 后，隐藏容器中的 worksheet 仍会残留；如需彻底清理需另外调 sheets v2 worksheet 删除 API',
    };
  }
  writeOutput(out);
}

main().catch(writeError);
