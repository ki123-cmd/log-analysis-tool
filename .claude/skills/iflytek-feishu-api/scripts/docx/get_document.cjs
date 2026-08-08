/**
 * get_document.cjs — 获取文档基本信息
 * ENV: DOC_ID (必需)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 */
const { createClient, runWithAuthMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const docId = process.env.DOC_ID;
  if (!docId) { console.error('ERROR: DOC_ID required'); process.exit(1); }
  await runWithAuthMode(async (userOpt) => {
    const res = await client.docx.document.get({ path: { document_id: docId } }, userOpt);
    writeOutput(res?.data?.document);
  });
}
main().catch(writeError);
