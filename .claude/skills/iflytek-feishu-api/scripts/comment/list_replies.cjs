/**
 * list_replies.cjs — 列出评论的所有回复（自动分页）
 * ENV: FILE_TOKEN (必需), COMMENT_ID (必需), FILE_TYPE (可选, 默认docx)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 */
const { createClient, getCallOptionsForMode, paginateAll, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const file_token = process.env.FILE_TOKEN;
  const comment_id = process.env.COMMENT_ID;
  if (!file_token) { console.error('ERROR: FILE_TOKEN required'); process.exit(1); }
  if (!comment_id) { console.error('ERROR: COMMENT_ID required'); process.exit(1); }
  const file_type = process.env.FILE_TYPE || 'docx';
  const items = await paginateAll(
    (pageToken, pageSize) => client.drive.v1.fileCommentReply.list({
      path: { file_token, comment_id },
      params: { file_type, page_size: pageSize, page_token: pageToken },
    }, userOpt),
    'items',
  );
  writeOutput(items);
}
main().catch(writeError);
