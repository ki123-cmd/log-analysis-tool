/**
 * approve_task.cjs — 审批任务同意
 * ENV: INPUT_JSON (必需, JSON文件路径, 包含 approval_code, instance_code, user_id, task_id)
 *
 * SDK: client.approval.v4.task.approve
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.approval.v4.task.approve({
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
