/**
 * get_export_task.cjs — 查询导出任务状态
 * ENV: TICKET (必需, 导出任务ticket), IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.drive.v1.exportTask.get
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const ticket = process.env.TICKET;
  if (!ticket) { console.error('ERROR: TICKET required'); process.exit(1); }
  const res = await client.drive.v1.exportTask.get({
    path: { ticket },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
