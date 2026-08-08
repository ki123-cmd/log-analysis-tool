/**
 * get_task.cjs — 获取知识空间异步任务状态
 * ENV: TASK_ID (必需)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.wiki.v2.task.get
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const taskId = process.env.TASK_ID;
  if (!taskId) { console.error('ERROR: TASK_ID required'); process.exit(1); }
  const res = await client.wiki.v2.task.get({
    path: { task_id: taskId },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
