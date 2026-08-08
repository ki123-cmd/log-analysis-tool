/**
 * get_file_meta.cjs — 批量获取文件元信息
 * ENV: INPUT_JSON (必需, JSON文件路径, 内容: {request_docs: [{doc_token, doc_type}]})
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.drive.v1.meta.batchQuery
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const input = readJsonInput();
  if (!input.request_docs) { console.error('ERROR: request_docs required in JSON'); process.exit(1); }
  const res = await client.drive.v1.meta.batchQuery({
    data: { request_docs: input.request_docs },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
