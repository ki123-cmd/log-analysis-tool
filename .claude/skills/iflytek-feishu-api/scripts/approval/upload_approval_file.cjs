/**
 * upload_approval_file.cjs — 上传审批附件
 * ENV: FILE_PATH (必需, 本地文件路径), FILE_NAME (必需)
 *
 * SDK: client.approval.v4.file.upload
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const fs = require('fs');
const client = createClient();

async function main() {
  const filePath = process.env.FILE_PATH;
  const fileName = process.env.FILE_NAME;
  if (!filePath) { console.error('ERROR: FILE_PATH required'); process.exit(1); }
  if (!fileName) { console.error('ERROR: FILE_NAME required'); process.exit(1); }
  const res = await client.approval.v4.file.upload({
    data: {
      name: fileName,
      type: 'attachment',
      content: fs.createReadStream(filePath),
    },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
