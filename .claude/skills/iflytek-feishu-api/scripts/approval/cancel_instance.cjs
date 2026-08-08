/**
 * cancel_instance.cjs — 撤回审批实例
 * ENV: INPUT_JSON (必需, JSON文件路径, 包含 approval_code, instance_code, user_id)
 *
 * SDK: client.approval.v4.instance.cancel
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.approval.v4.instance.cancel({
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
