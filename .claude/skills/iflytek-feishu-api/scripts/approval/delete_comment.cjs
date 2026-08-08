/**
 * delete_comment.cjs — 删除审批实例评论
 * ENV: INSTANCE_ID (必需), COMMENT_ID (必需)
 *
 * SDK: client.approval.v4.instanceComment.delete
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const instanceId = process.env.INSTANCE_ID;
  const commentId = process.env.COMMENT_ID;
  if (!instanceId) { console.error('ERROR: INSTANCE_ID required'); process.exit(1); }
  if (!commentId) { console.error('ERROR: COMMENT_ID required'); process.exit(1); }
  const res = await client.approval.v4.instanceComment.delete({
    path: { instance_id: instanceId, comment_id: commentId },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
