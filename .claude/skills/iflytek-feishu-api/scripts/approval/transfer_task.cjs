/**
 * transfer_task.cjs — 审批任务转交
 * ENV: INPUT_JSON (必需, JSON文件路径)
 *
 * SDK: client.approval.v4.task.transfer
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.approval.v4.task.transfer({
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
