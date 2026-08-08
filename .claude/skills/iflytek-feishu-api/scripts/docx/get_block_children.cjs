/**
 * get_block_children.cjs — 获取所有子块
 * ENV: DOC_ID (必需), BLOCK_ID (必需), IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 */
const { createClient, getCallOptionsForMode, paginateAll, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const docId = process.env.DOC_ID;
  const blockId = process.env.BLOCK_ID;
  if (!docId || !blockId) { console.error('ERROR: DOC_ID and BLOCK_ID required'); process.exit(1); }
  const items = await paginateAll((pageToken, pageSize) =>
    client.docx.documentBlockChildren.get({
      path: { document_id: docId, block_id: blockId },
      params: { page_size: pageSize, page_token: pageToken },
    }, userOpt)
  );
  writeOutput({ total: items.length, children: items });
}
main().catch(writeError);
