/**
 * move_file.cjs — 移动文件到指定文件夹
 * ENV: FILE_TOKEN (必需), FOLDER_TOKEN (必需, 目标文件夹),
 *      TYPE (可选, 默认 docx; 可选 file/folder/docx/doc/sheet/bitable/mindnote/slides — 飞书 API 必填字段),
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.drive.v1.file.move
 */
const { createClient, getCallOptionsForMode, resolveFolderToken, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const fileToken = process.env.FILE_TOKEN;
  const folderToken = resolveFolderToken(process.env.FOLDER_TOKEN);
  const type = process.env.TYPE || 'docx';
  if (!fileToken) { console.error('ERROR: FILE_TOKEN required'); process.exit(1); }
  if (!folderToken) { console.error('ERROR: FOLDER_TOKEN required (env or config.defaultFolderToken)'); process.exit(1); }
  const res = await client.drive.v1.file.move({
    path: { file_token: fileToken },
    data: { type, folder_token: folderToken },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
