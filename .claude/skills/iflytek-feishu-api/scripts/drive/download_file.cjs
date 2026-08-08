/**
 * download_file.cjs — 下载文件 (返回流写入本地文件)
 * ENV: FILE_TOKEN (必需), OUTPUT_PATH (必需, 本地保存路径), IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.drive.v1.file.download
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const fileToken = process.env.FILE_TOKEN;
  const outputPath = process.env.OUTPUT_PATH;
  if (!fileToken) { console.error('ERROR: FILE_TOKEN required'); process.exit(1); }
  if (!outputPath) { console.error('ERROR: OUTPUT_PATH required'); process.exit(1); }
  const res = await client.drive.v1.file.download({
    path: { file_token: fileToken },
  }, userOpt);
  await res.writeFile(outputPath);
  writeOutput({ path: outputPath });
}
main().catch(writeError);
