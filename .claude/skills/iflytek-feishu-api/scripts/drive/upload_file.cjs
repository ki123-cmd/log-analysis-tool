/**
 * upload_file.cjs — 上传文件 (单次上传)
 * ENV: FILE_PATH (必需, 本地文件路径), FILE_NAME (必需), PARENT_TOKEN (必需, 父文件夹token), PARENT_TYPE (可选, 默认 explorer)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.drive.v1.file.uploadAll
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const fs = require('fs');
const path = require('path');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const filePath = process.env.FILE_PATH;
  const fileName = process.env.FILE_NAME;
  const parentToken = process.env.PARENT_TOKEN;
  const parentType = process.env.PARENT_TYPE || 'explorer';
  if (!filePath) { console.error('ERROR: FILE_PATH required'); process.exit(1); }
  if (!fileName) { console.error('ERROR: FILE_NAME required'); process.exit(1); }
  if (!parentToken) { console.error('ERROR: PARENT_TOKEN required'); process.exit(1); }
  const stat = fs.statSync(filePath);
  const res = await client.drive.v1.file.uploadAll({
    data: {
      file_name: fileName,
      parent_type: parentType,
      parent_node: parentToken,
      size: stat.size,
      file: fs.createReadStream(filePath),
    },
  }, userOpt);
  const out = res?.data?.file_token ? res.data : res?.file_token ? { file_token: res.file_token } : res;
  writeOutput(out);
}
main().catch(writeError);
