/**
 * patch_subtask.cjs — 更新子任务
 * ENV: TASK_GUID (必需), SUBTASK_GUID (必需), INPUT_JSON (必需, JSON文件路径)
 *
 * SDK: client.task.v2.task.patch (subtasks are tasks; taskSubtask only has create/list)
 * NOTE: taskSubtask.patch does not exist. Subtasks are regular tasks,
 * so we use task.patch with the subtask's GUID directly.
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const taskGuid = process.env.TASK_GUID;
  const subtaskGuid = process.env.SUBTASK_GUID;
  if (!taskGuid) { console.error('ERROR: TASK_GUID required'); process.exit(1); }
  if (!subtaskGuid) { console.error('ERROR: SUBTASK_GUID required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.task.v2.task.patch({
    path: { task_guid: subtaskGuid },
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
