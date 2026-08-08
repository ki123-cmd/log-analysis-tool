/**
 * delete_tasklist.cjs — 删除任务清单
 * ENV: TASKLIST_GUID (必需)
 *
 * SDK: client.task.v2.tasklist.delete
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const tasklistGuid = process.env.TASKLIST_GUID;
  if (!tasklistGuid) { console.error('ERROR: TASKLIST_GUID required'); process.exit(1); }
  const res = await client.task.v2.tasklist.delete({
    path: { tasklist_guid: tasklistGuid },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
