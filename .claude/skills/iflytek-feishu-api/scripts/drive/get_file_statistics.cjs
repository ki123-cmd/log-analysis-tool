/**
 * get_file_statistics.cjs — 获取文件统计信息 (阅读/点赞/评论数等)
 * ENV: FILE_TOKEN (必需), FILE_TYPE (必需, e.g. doc/docx/sheet/bitable), IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.drive.v1.fileStatistics.get
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const fileToken = process.env.FILE_TOKEN;
  const fileType = process.env.FILE_TYPE;
  if (!fileToken) { console.error('ERROR: FILE_TOKEN required'); process.exit(1); }
  if (!fileType) { console.error('ERROR: FILE_TYPE required'); process.exit(1); }
  const res = await client.drive.v1.fileStatistics.get({
    path: { file_token: fileToken },
    params: { file_type: fileType },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
