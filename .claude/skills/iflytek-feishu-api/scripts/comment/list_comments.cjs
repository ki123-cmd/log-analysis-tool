/**
 * list_comments.cjs — 列出所有评论（自动分页）
 * ENV: FILE_TOKEN (必需), FILE_TYPE (可选, 默认docx)
 *      IS_WHOLE (可选, 默认 false — i讯飞实例 is_whole=true 文档级评论接口不可用)
 *      IS_SOLVED (可选)
 *      USER_ID_TYPE (可选, 默认 open_id)
 *      PAGE_SIZE (可选, 脚本默认 20；i讯飞实例 ≥100 必报 1069302)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 */
const { createClient, getCallOptionsForMode, paginateAll, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const file_token = process.env.FILE_TOKEN;
  if (!file_token) { console.error('ERROR: FILE_TOKEN required'); process.exit(1); }
  const file_type = process.env.FILE_TYPE || 'docx';
  const is_whole = process.env.IS_WHOLE !== undefined ? process.env.IS_WHOLE === 'true' : false;
  const user_id_type = process.env.USER_ID_TYPE || 'open_id';
  const params = { file_type, is_whole, user_id_type };
  if (process.env.IS_SOLVED !== undefined) {
    params.is_solved = process.env.IS_SOLVED === 'true';
  }
  const items = await paginateAll(
    (pageToken, ps) => client.drive.v1.fileComment.list({
      path: { file_token },
      params: { ...params, page_size: ps, page_token: pageToken },
    }, userOpt),
    'items',
    20,
  );
  writeOutput(items);
}
main().catch(writeError);
