/**
 * get_root_folder_meta.cjs — 获取「我的空间」根文件夹元数据
 * ENV: IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * NOTE: 该接口为 v2 explorer API，SDK 无直接方法，使用 client.request()。
 * 输出: { id, token, user_id }
 *   token 可作为 create_folder/upload_file 等接口的 PARENT_TOKEN 使用，
 *   user 身份调用时返回的是当前登录用户的「我的空间」根目录；
 *   tenant 身份调用时通常无可用根目录（机器人/应用没有个人空间），可能返回空。
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const res = await client.request({
    method: 'GET',
    url: '/open-apis/drive/explorer/v2/root_folder/meta',
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
