/**
 * create_export_task.cjs — 创建导出任务
 * ENV: FILE_TOKEN (必需), FILE_TYPE (必需, e.g. docx/sheet/bitable), EXPORT_TYPE (必需, e.g. pdf/docx/xlsx)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.drive.v1.exportTask.create
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const fileToken = process.env.FILE_TOKEN;
  const fileType = process.env.FILE_TYPE;
  const exportType = process.env.EXPORT_TYPE;
  if (!fileToken) { console.error('ERROR: FILE_TOKEN required'); process.exit(1); }
  if (!fileType) { console.error('ERROR: FILE_TYPE required'); process.exit(1); }
  if (!exportType) { console.error('ERROR: EXPORT_TYPE required'); process.exit(1); }
  const res = await client.drive.v1.exportTask.create({
    data: { file_extension: exportType, token: fileToken, type: fileType },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
