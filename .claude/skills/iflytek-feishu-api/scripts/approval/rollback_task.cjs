/**
 * rollback_task.cjs — 审批任务退回
 * ENV: INPUT_JSON (必需, JSON文件路径)
 *
 * SDK: client.approval.v4.instance.specifiedRollback
 * NOTE: specifiedRollback is on the instance namespace, not task.
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.approval.v4.instance.specifiedRollback({
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
