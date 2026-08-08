/**
 * get_folder_meta.cjs — 获取指定文件夹的元数据
 * ENV: FOLDER_TOKEN (必需)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * NOTE: v2 explorer API，SDK 无直接方法，使用 client.request()。
 *   返回 { id, name, token, parent_id, own_uid, create_uid, ... }
 *   与 get_file_meta.cjs (v1 batch_query) 区别：v2 提供 parent_id/own_uid 等 explorer 专用字段，
 *   适合反查父文件夹、判断归属等场景。
 */
const { createClient, getCallOptionsForMode, resolveFolderToken, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const folderToken = resolveFolderToken(process.env.FOLDER_TOKEN);
  if (!folderToken) { console.error('ERROR: FOLDER_TOKEN required (env or config.defaultFolderToken)'); process.exit(1); }
  const res = await client.request({
    method: 'GET',
    url: `/open-apis/drive/explorer/v2/folder/${folderToken}/meta`,
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
