/**
 * delete_subtask.cjs — 删除子任务
 * ENV: TASK_GUID (必需), SUBTASK_GUID (必需)
 *
 * SDK: client.task.v2.task.delete (subtasks are tasks; taskSubtask only has create/list)
 * NOTE: taskSubtask.delete does not exist. Subtasks are regular tasks,
 * so we use task.delete with the subtask's GUID directly.
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const taskGuid = process.env.TASK_GUID;
  const subtaskGuid = process.env.SUBTASK_GUID;
  if (!taskGuid) { console.error('ERROR: TASK_GUID required'); process.exit(1); }
  if (!subtaskGuid) { console.error('ERROR: SUBTASK_GUID required'); process.exit(1); }
  const res = await client.task.v2.task.delete({
    path: { task_guid: subtaskGuid },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
