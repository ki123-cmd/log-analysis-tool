/**
 * create_comment.cjs — 创建审批实例评论
 * ENV: INSTANCE_ID (必需), INPUT_JSON (必需, JSON文件路径, 包含 content)
 *
 * SDK: client.approval.v4.instanceComment.create
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const instanceId = process.env.INSTANCE_ID;
  if (!instanceId) { console.error('ERROR: INSTANCE_ID required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.approval.v4.instanceComment.create({
    path: { instance_id: instanceId },
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
