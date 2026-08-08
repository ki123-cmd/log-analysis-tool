/**
 * update_task_comment.cjs — 更新任务评论
 * ENV: COMMENT_ID (必需), INPUT_JSON (必需, JSON文件路径)
 *
 * SDK: client.task.v2.comment.patch
 * NOTE: comment.update does not exist; use comment.patch instead.
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const commentId = process.env.COMMENT_ID;
  if (!commentId) { console.error('ERROR: COMMENT_ID required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.task.v2.comment.patch({
    path: { comment_id: commentId },
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
