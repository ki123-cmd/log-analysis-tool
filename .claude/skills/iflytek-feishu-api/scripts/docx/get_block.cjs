/**
 * get_block.cjs — 获取块的内容
 * ENV: DOC_ID (必需), BLOCK_ID (必需), IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const docId = process.env.DOC_ID;
  const blockId = process.env.BLOCK_ID;
  if (!docId || !blockId) { console.error('ERROR: DOC_ID and BLOCK_ID required'); process.exit(1); }
  const res = await client.docx.documentBlock.get({
    path: { document_id: docId, block_id: blockId },
  }, userOpt);
  writeOutput(res?.data?.block);
}
main().catch(writeError);
