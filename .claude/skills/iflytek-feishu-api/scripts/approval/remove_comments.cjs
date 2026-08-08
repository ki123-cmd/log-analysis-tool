/**
 * remove_comments.cjs — 清空审批实例评论
 * ENV: INSTANCE_ID (必需)
 *
 * SDK: client.approval.v4.instanceComment.remove
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const instanceId = process.env.INSTANCE_ID;
  if (!instanceId) { console.error('ERROR: INSTANCE_ID required'); process.exit(1); }
  const res = await client.approval.v4.instanceComment.remove({
    path: { instance_id: instanceId },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
