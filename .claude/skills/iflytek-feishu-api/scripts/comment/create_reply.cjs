/**
 * create_reply.cjs — 创建评论回复
 * ENV: FILE_TOKEN (必需), COMMENT_ID (必需), FILE_TYPE (可选, 默认docx), INPUT_JSON (必需, {content})
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * NOTE: client.drive.v1.fileCommentReply.create may not be available in the
 * current SDK version (fileCommentReply only exposes delete/list/update).
 * This script attempts the call and provides a clear error if unsupported.
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const file_token = process.env.FILE_TOKEN;
  const comment_id = process.env.COMMENT_ID;
  if (!file_token) { console.error('ERROR: FILE_TOKEN required'); process.exit(1); }
  if (!comment_id) { console.error('ERROR: COMMENT_ID required'); process.exit(1); }
  const file_type = process.env.FILE_TYPE || 'docx';
  const input = readJsonInput();
  try {
    const res = await client.drive.v1.fileCommentReply.create({
      path: { file_token, comment_id },
      params: { file_type },
      data: input,
    }, userOpt);
    writeOutput(res?.data);
  } catch (err) {
    if (err instanceof TypeError && /create.*not a function|cannot read/i.test(err.message)) {
      console.error(JSON.stringify({ error: 'fileCommentReply.create is not available in this SDK version. The method is not exposed — available methods are: delete, list, update.' }));
      process.exit(1);
    }
    throw err;
  }
}
main().catch(writeError);
