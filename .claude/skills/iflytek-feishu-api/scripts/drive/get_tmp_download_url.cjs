/**
 * get_tmp_download_url.cjs — 批量获取素材临时下载链接
 * ENV: INPUT_JSON (必需, JSON文件路径, 内容: {file_tokens: ["token1","token2"]})
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.drive.v1.media.batchGetTmpDownloadUrl
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const input = readJsonInput();
  if (!input.file_tokens || !input.file_tokens.length) { console.error('ERROR: file_tokens required in JSON'); process.exit(1); }
  const res = await client.drive.v1.media.batchGetTmpDownloadUrl({
    params: { file_tokens: input.file_tokens },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
