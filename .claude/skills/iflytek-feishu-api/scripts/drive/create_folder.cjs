/**
 * create_folder.cjs — 创建文件夹
 * ENV: FOLDER_NAME (必需)
 *      PARENT_TOKEN (可选, 父文件夹token; 未传时自动取当前身份「我的空间」根目录 token)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.drive.v1.file.createFolder
 *
 * NOTE: createFolder 接口要求 folder_token 必填（即使是根目录）。
 *   未传 PARENT_TOKEN 时，自动调 /drive/explorer/v2/root_folder/meta 兜底取根目录 token。
 *   tenant 身份通常没有「我的空间」，建议显式传 PARENT_TOKEN 或改用 user 身份。
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function resolveRootFolderToken() {
  const res = await client.request({
    method: 'GET',
    url: '/open-apis/drive/explorer/v2/root_folder/meta',
  }, userOpt);
  const token = res?.data?.token;
  if (!token) throw new Error('failed to resolve root folder token (empty); 当前身份可能没有我的空间，请显式传 PARENT_TOKEN');
  return token;
}

async function main() {
  const name = process.env.FOLDER_NAME;
  if (!name) { console.error('ERROR: FOLDER_NAME required'); process.exit(1); }
  const folder_token = process.env.PARENT_TOKEN || await resolveRootFolderToken();
  const res = await client.drive.v1.file.createFolder({
    data: { name, folder_token },
  }, userOpt);
  writeOutput({
    ...(res?.data || {}),
    parent_token: folder_token,
    parent_resolved_from: process.env.PARENT_TOKEN ? 'env' : 'root_folder_meta',
  });
}
main().catch(writeError);
