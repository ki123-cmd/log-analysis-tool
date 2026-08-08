/**
 * upload_file.cjs — 上传文件
 * ENV: FILE_PATH (必需), FILE_TYPE (必需, opus/mp4/pdf/doc/xls/ppt/stream), FILE_NAME (可选)
 *
 * SDK: client.im.v1.file.create
 */
const fs = require('fs');
const path = require('path');
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const filePath = process.env.FILE_PATH;
  const fileType = process.env.FILE_TYPE;
  const fileName = process.env.FILE_NAME || path.basename(filePath);
  if (!filePath) { console.error('ERROR: FILE_PATH required'); process.exit(1); }
  if (!fileType) { console.error('ERROR: FILE_TYPE required'); process.exit(1); }
  const res = await client.im.v1.file.create({
    data: { file_type: fileType, file_name: fileName, file: fs.createReadStream(filePath) },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
