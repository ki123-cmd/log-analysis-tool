/**
 * merge_table_cells.cjs — DocX 表格单元格合并 / 拆分（便捷脚本）
 *
 * 这是 batch_update_blocks.cjs 的便捷封装，避免 AI 漏看「合并/拆分单元格」入口
 * 而误把 DocX 表格当成电子表格(Sheet)去调 sheets/v2/spreadsheets/.../merge_cells。
 *
 * ENV:
 *   DOC_ID            — 必需，文档 ID
 *   BLOCK_ID          — 必需，**表格块的 block_id**（block_type=31，不是 cell 的 id）
 *   ACTION            — 可选，merge | unmerge，默认 merge
 *   IFLYTEK_AUTH_MODE — 可选: tenant 默认 / user / auto
 *
 * STDIN JSON（或 INPUT_JSON 指向的 JSON 文件）:
 *   ACTION=merge   →  { "row_start_index": N, "row_end_index": N,
 *                        "column_start_index": N, "column_end_index": N }
 *                     （区间均为左闭右开，与 batch_update_blocks 现有约定一致）
 *   ACTION=unmerge →  { "row_index": N, "column_index": N }
 *
 * 示例：
 *   # 合并第 1-2 行、第 0 列（左闭右开 → 实际占两行一列）
 *   DOC_ID='doxrzXXX' BLOCK_ID='blkTableXXX' \
 *     node scripts/docx/merge_table_cells.cjs <<'EOF'
 *   { "row_start_index": 1, "row_end_index": 3, "column_start_index": 0, "column_end_index": 1 }
 *   EOF
 *
 *   # 拆分位于第 1 行第 0 列的合并单元格
 *   DOC_ID='doxrzXXX' BLOCK_ID='blkTableXXX' ACTION=unmerge \
 *     node scripts/docx/merge_table_cells.cjs <<'EOF'
 *   { "row_index": 1, "column_index": 0 }
 *   EOF
 */
const { createClient, getCallOptionsForMode, getRevision, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const docId = process.env.DOC_ID;
  const blockId = process.env.BLOCK_ID;
  if (!docId) { console.error('ERROR: DOC_ID required'); process.exit(1); }
  if (!blockId) { console.error('ERROR: BLOCK_ID required (表格块 block_id, block_type=31)'); process.exit(1); }

  const action = String(process.env.ACTION || 'merge').toLowerCase();
  if (action !== 'merge' && action !== 'unmerge') {
    console.error('ERROR: ACTION must be "merge" or "unmerge"'); process.exit(1);
  }

  const input = readJsonInput();

  let request;
  if (action === 'merge') {
    const required = ['row_start_index', 'row_end_index', 'column_start_index', 'column_end_index'];
    const missing = required.filter(k => input?.[k] === undefined || input[k] === null);
    if (missing.length) {
      console.error('ERROR: merge 操作缺少字段: ' + missing.join(', ') + '；区间为左闭右开');
      process.exit(1);
    }
    request = {
      block_id: blockId,
      merge_table_cells: {
        row_start_index: Number(input.row_start_index),
        row_end_index: Number(input.row_end_index),
        column_start_index: Number(input.column_start_index),
        column_end_index: Number(input.column_end_index),
      },
    };
  } else {
    if (input?.row_index === undefined || input?.column_index === undefined) {
      console.error('ERROR: unmerge 操作需要 row_index 和 column_index'); process.exit(1);
    }
    request = {
      block_id: blockId,
      unmerge_table_cells: {
        row_index: Number(input.row_index),
        column_index: Number(input.column_index),
      },
    };
  }

  const rev = await getRevision(client, docId, userOpt);
  const res = await client.docx.documentBlock.batchUpdate({
    path: { document_id: docId },
    params: { document_revision_id: rev },
    data: { requests: [request] },
  }, userOpt);

  const apiData = res?.data || {};
  writeOutput({
    ok: true,
    document_id: docId,
    block_id: blockId,
    action,
    document_revision_id: apiData.document_revision_id,
    blocks: apiData.blocks,
  });
}
main().catch(writeError);
