/**
 * list_subtasks.cjs — 获取子任务列表
 * ENV: TASK_GUID (必需)
 *
 * SDK: client.task.v2.taskSubtask.list with paginateAll
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const taskGuid = process.env.TASK_GUID;
  if (!taskGuid) { console.error('ERROR: TASK_GUID required'); process.exit(1); }
  const items = await paginateAll((pageToken, pageSize) =>
    client.task.v2.taskSubtask.list({
      path: { task_guid: taskGuid },
      params: {
        page_size: pageSize,
        page_token: pageToken,
      },
    })
  , 'items');
  writeOutput({ total: items.length, items });
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
