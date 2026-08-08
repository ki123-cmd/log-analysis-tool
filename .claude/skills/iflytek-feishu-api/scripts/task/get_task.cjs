/**
 * get_task.cjs — 获取任务详情
 * ENV: TASK_GUID (必需)
 *
 * SDK: client.task.v2.task.get
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const taskGuid = process.env.TASK_GUID;
  if (!taskGuid) { console.error('ERROR: TASK_GUID required'); process.exit(1); }
  const res = await client.task.v2.task.get({
    path: { task_guid: taskGuid },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
