/**
 * create_block.cjs — 创建块（在指定父块下添加子块）
 * ENV: DOC_ID (必需), BLOCK_ID (必需, 父块ID, 文档根=DOC_ID), INPUT_JSON (必需, 包含 children 数组), IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 * INPUT_JSON 格式: { "children": [{block_type: 2, text: {elements: [{text_run: {content: "Hello"}}]}}], "index": -1 }
 */
const { createClient, getCallOptionsForMode, getRevision, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const docId = process.env.DOC_ID;
  const blockId = process.env.BLOCK_ID || docId;
  if (!docId) { console.error('ERROR: DOC_ID required'); process.exit(1); }
  const input = readJsonInput();
  if (!input?.children) { console.error('ERROR: INPUT_JSON must contain "children" array'); process.exit(1); }
  const rev = await getRevision(client, docId, userOpt);
  const res = await client.docx.documentBlockChildren.create({
    path: { document_id: docId, block_id: blockId },
    params: { document_revision_id: rev },
    data: { children: input.children, index: input.index ?? -1 },
  }, userOpt);
  writeOutput({ children: res?.data?.children, revision: rev });
}
main().catch(writeError);
