/**
 * patch_tasklist.cjs — 更新任务清单
 * ENV: TASKLIST_GUID (必需), INPUT_JSON (必需, JSON文件路径)
 *
 * SDK: client.task.v2.tasklist.patch
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const tasklistGuid = process.env.TASKLIST_GUID;
  if (!tasklistGuid) { console.error('ERROR: TASKLIST_GUID required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.task.v2.tasklist.patch({
    path: { tasklist_guid: tasklistGuid },
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
