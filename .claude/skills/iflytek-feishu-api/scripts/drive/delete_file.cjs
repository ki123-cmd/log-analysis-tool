/**
 * delete_file.cjs — 删除文件或文件夹
 * ENV: FILE_TOKEN (必需), FILE_TYPE (可选, 默认 docx, 可选: doc/docx/sheet/bitable/file/folder), IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.drive.v1.file.delete
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const fileToken = process.env.FILE_TOKEN;
  if (!fileToken) { console.error('ERROR: FILE_TOKEN required'); process.exit(1); }
  const type = process.env.FILE_TYPE || 'docx';
  const res = await client.drive.v1.file.delete({
    path: { file_token: fileToken },
    params: { type },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
