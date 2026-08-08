/**
 * update_block.cjs — 更新块的内容
 * ENV: DOC_ID (必需), BLOCK_ID (必需), INPUT_JSON (必需), IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 * INPUT_JSON 格式取决于操作类型:
 *   更新文本: { "update_text_elements": { "elements": [...] } }
 *   替换图片: { "replace_image": { "token": "xxx" } }
 *   更新表格属性: { "update_table_property": { ... } }
 */
const { createClient, getCallOptionsForMode, getRevision, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const docId = process.env.DOC_ID;
  const blockId = process.env.BLOCK_ID;
  if (!docId || !blockId) { console.error('ERROR: DOC_ID and BLOCK_ID required'); process.exit(1); }
  const input = readJsonInput();
  const rev = await getRevision(client, docId, userOpt);
  const res = await client.docx.documentBlock.patch({
    path: { document_id: docId, block_id: blockId },
    params: { document_revision_id: rev },
    data: input,
  }, userOpt);
  writeOutput(res?.data?.block);
}
main().catch(writeError);
