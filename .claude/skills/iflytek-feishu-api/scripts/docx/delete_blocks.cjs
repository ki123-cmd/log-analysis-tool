/**
 * delete_blocks.cjs — 删除块
 * ENV: DOC_ID (必需), BLOCK_ID (必需, 父块ID), START_INDEX (必需), END_INDEX (必需), IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 */
const { createClient, getCallOptionsForMode, getRevision, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const docId = process.env.DOC_ID;
  const blockId = process.env.BLOCK_ID;
  const startIndex = Number(process.env.START_INDEX);
  const endIndex = Number(process.env.END_INDEX);
  if (!docId || !blockId || isNaN(startIndex) || isNaN(endIndex)) {
    console.error('ERROR: DOC_ID, BLOCK_ID, START_INDEX, END_INDEX required'); process.exit(1);
  }
  const rev = await getRevision(client, docId, userOpt);
  const res = await client.docx.documentBlockChildren.batchDelete({
    path: { document_id: docId, block_id: blockId },
    params: { document_revision_id: rev },
    data: { start_index: startIndex, end_index: endIndex },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
