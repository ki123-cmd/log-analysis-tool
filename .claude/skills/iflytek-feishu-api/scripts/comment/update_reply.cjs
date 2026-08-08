/**
 * update_reply.cjs — 更新评论回复
 * ENV: FILE_TOKEN (必需), COMMENT_ID (必需), REPLY_ID (必需), FILE_TYPE (可选, 默认docx), INPUT_JSON (必需)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const file_token = process.env.FILE_TOKEN;
  const comment_id = process.env.COMMENT_ID;
  const reply_id = process.env.REPLY_ID;
  if (!file_token) { console.error('ERROR: FILE_TOKEN required'); process.exit(1); }
  if (!comment_id) { console.error('ERROR: COMMENT_ID required'); process.exit(1); }
  if (!reply_id) { console.error('ERROR: REPLY_ID required'); process.exit(1); }
  const file_type = process.env.FILE_TYPE || 'docx';
  const input = readJsonInput();
  const res = await client.drive.v1.fileCommentReply.update({
    path: { file_token, comment_id, reply_id },
    params: { file_type },
    data: input,
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
