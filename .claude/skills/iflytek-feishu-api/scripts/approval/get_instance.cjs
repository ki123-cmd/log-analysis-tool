/**
 * get_instance.cjs — 获取审批实例详情
 * ENV: INSTANCE_ID (必需)
 *
 * SDK: client.approval.v4.instance.get
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const instanceId = process.env.INSTANCE_ID;
  if (!instanceId) { console.error('ERROR: INSTANCE_ID required'); process.exit(1); }
  const res = await client.approval.v4.instance.get({
    path: { instance_id: instanceId },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
