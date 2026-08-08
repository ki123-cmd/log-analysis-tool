/**
 * delete_task_comment.cjs — 删除任务评论
 * ENV: COMMENT_ID (必需)
 *
 * SDK: client.task.v2.comment.delete
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const commentId = process.env.COMMENT_ID;
  if (!commentId) { console.error('ERROR: COMMENT_ID required'); process.exit(1); }
  const res = await client.task.v2.comment.delete({
    path: { comment_id: commentId },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
