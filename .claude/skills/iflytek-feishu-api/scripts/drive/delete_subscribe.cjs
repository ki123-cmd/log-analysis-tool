/**
 * delete_subscribe.cjs — 取消订阅文件变更通知
 * ENV: FILE_TOKEN (必需), FILE_TYPE (可选, 默认 docx; 飞书 API 必填: docx/doc/sheet/bitable/file/folder),
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.drive.v1.file.deleteSubscribe
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const fileToken = process.env.FILE_TOKEN;
  const fileType = process.env.FILE_TYPE || 'docx';
  if (!fileToken) { console.error('ERROR: FILE_TOKEN required'); process.exit(1); }
  const res = await client.drive.v1.file.deleteSubscribe({
    path: { file_token: fileToken },
    params: { file_type: fileType },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
