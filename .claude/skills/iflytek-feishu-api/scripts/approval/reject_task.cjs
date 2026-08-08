/**
 * reject_task.cjs — 审批任务拒绝
 * ENV: INPUT_JSON (必需, JSON文件路径)
 *
 * SDK: client.approval.v4.task.reject
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.approval.v4.task.reject({
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
