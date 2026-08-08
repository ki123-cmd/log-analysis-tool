/**
 * list_files.cjs — 获取文件夹中的文件清单
 * ENV: FOLDER_TOKEN (可选, 为空则列出根目录/我的空间), IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.drive.v1.file.list
 */
const { createClient, getCallOptionsForMode, paginateAll, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const folderToken = process.env.FOLDER_TOKEN || '';
  const items = await paginateAll((pageToken, pageSize) =>
    client.drive.v1.file.list({
      params: { folder_token: folderToken, page_size: pageSize, page_token: pageToken },
    }, userOpt)
  , 'files');
  writeOutput({
    total: items.length,
    files: items.map(f => ({
      name: f.name,
      token: f.token,
      type: f.type,
      url: f.url,
      created_time: f.created_time,
      modified_time: f.modified_time,
      owner_id: f.owner_id,
    })),
  });
}
main().catch(writeError);
