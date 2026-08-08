/**
 * get_raw_content.cjs — 获取文档纯文本内容
 * ENV: DOC_ID (必需), DOC_LANG (可选: 0=中文默认, 1=英文, 2=日文)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 */
const { createClient, runWithAuthMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const docId = process.env.DOC_ID;
  if (!docId) { console.error('ERROR: DOC_ID required'); process.exit(1); }
  const params = {};
  if (process.env.DOC_LANG) params.lang = Number(process.env.DOC_LANG);
  await runWithAuthMode(async (userOpt) => {
    const res = await client.docx.document.rawContent({ path: { document_id: docId }, params }, userOpt);
    writeOutput({ content: res?.data?.content });
  });
}
main().catch(writeError);
