/**
 * upload_attachment.cjs — 上传任务附件
 * ENV: FILE_PATH (必需, 本地文件路径), TASK_GUID (必需)
 *
 * SDK: client.task.v2.attachment.upload
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const fs = require('fs');
const path = require('path');
const client = createClient();

async function main() {
  const filePath = process.env.FILE_PATH;
  const taskGuid = process.env.TASK_GUID;
  if (!filePath) { console.error('ERROR: FILE_PATH required'); process.exit(1); }
  if (!taskGuid) { console.error('ERROR: TASK_GUID required'); process.exit(1); }
  const fileName = path.basename(filePath);
  const res = await client.task.v2.attachment.upload({
    data: {
      resource_type: 'task',
      resource_id: taskGuid,
      file: fs.createReadStream(filePath),
      file_name: fileName,
    },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
