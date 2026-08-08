/**
 * add_task_members.cjs — 添加任务成员
 * ENV: TASK_GUID (必需), INPUT_JSON (必需, JSON文件路径, 包含 members:[])
 *
 * SDK: client.task.v2.task.addMembers
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const taskGuid = process.env.TASK_GUID;
  if (!taskGuid) { console.error('ERROR: TASK_GUID required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.task.v2.task.addMembers({
    path: { task_guid: taskGuid },
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
