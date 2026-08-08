/**
 * get_file.cjs — 下载文件
 * ENV: FILE_KEY (必需), OUTPUT_PATH (必需, 保存路径)
 *
 * SDK: client.im.v1.file.get — stream to file
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const fileKey = process.env.FILE_KEY;
  const outputPath = process.env.OUTPUT_PATH;
  if (!fileKey) { console.error('ERROR: FILE_KEY required'); process.exit(1); }
  if (!outputPath) { console.error('ERROR: OUTPUT_PATH required'); process.exit(1); }
  const res = await client.im.v1.file.get({
    path: { file_key: fileKey },
  });
  await res.writeFile(outputPath);
  writeOutput({ file_key: fileKey, path: outputPath });
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
