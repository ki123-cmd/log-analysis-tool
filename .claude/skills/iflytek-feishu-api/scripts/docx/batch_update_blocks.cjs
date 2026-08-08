/**
 * batch_update_blocks.cjs — 批量修改文档块（支持多种操作类型）
 *
 * ENV: DOC_ID (必需), IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * STDIN JSON:
 * { "requests": [{ "block_id": "xxx", "<操作类型>": {...} }, ...] }
 *
 * 支持的操作类型：
 *   update_text_elements  — 更新文本内容（text/heading/bullet/ordered/code/quote/todo）
 *   replace_image         — 替换图片 { token, width, height }
 *   insert_table_row      — 表格插入行 { row_index, insert_count }（注意添加后需要填充单元格）
 *   insert_table_column   — 表格插入列 { column_index, insert_count }
 *   delete_table_rows     — 表格删除行 { row_start_index, row_end_index }（左闭右开区间，不可删表头 row_start_index=0）
 *   delete_table_columns  — 表格删除列 { column_start_index, column_end_index }（左闭右开区间）
 *   merge_table_cells     — 合并单元格 { row_start_index, row_end_index, column_start_index, column_end_index }（左闭右开区间）
 *   unmerge_table_cells   — 拆分单元格 { row_index, column_index }
 *   update_callout        — 修改高亮块属性 { background_color, border_color, emoji_id }
 *
 * 示例：
 *   # 更新文本
 *   DOC_ID='doxrzXXX' node scripts/docx/batch_update_blocks.cjs <<'EOF'
 *   { "requests": [{ "block_id": "blkXXX", "update_text_elements": { "elements": [{"text_run":{"content":"新内容"}}], "style": {"align":1} } }] }
 *   EOF
 *
 *   # 表格追加 2 行（在第 3 行后插入）
 *   DOC_ID='doxrzXXX' node scripts/docx/batch_update_blocks.cjs <<'EOF'
 *   { "requests": [{ "block_id": "tableBlockId", "insert_table_row": { "row_index": 3, "insert_count": 2 } }] }
 *   EOF
 *
 *   # 合并单元格（第1-2行、第0列，左闭右开）
 *   DOC_ID='doxrzXXX' node scripts/docx/batch_update_blocks.cjs <<'EOF'
 *   { "requests": [{ "block_id": "tableBlockId", "merge_table_cells": { "row_start_index": 1, "row_end_index": 3, "column_start_index": 0, "column_end_index": 1 } }] }
 *   EOF
 */
const { createClient, getCallOptionsForMode, getRevision, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const docId = process.env.DOC_ID;
  if (!docId) { console.error('ERROR: DOC_ID required'); process.exit(1); }
  const input = readJsonInput();
  if (!input?.requests) { console.error('ERROR: stdin JSON must contain "requests" array'); process.exit(1); }
  const rev = await getRevision(client, docId, userOpt);
  const res = await client.docx.documentBlock.batchUpdate({
    path: { document_id: docId },
    params: { document_revision_id: rev },
    data: { requests: input.requests },
  }, userOpt);

  const result = res?.data || {};
  // hints: 表格行操作后需要填充单元格
  const hasTableRowInsert = input.requests.some(r => r.insert_table_row);
  if (hasTableRowInsert) {
    result.hint = '插入行后新单元格为空，需用 get_block.cjs 获取新的 cells 列表，再用本脚本的 update_text_elements 逐格填充内容';
  }
  writeOutput(result);
}
main().catch(writeError);
