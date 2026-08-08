/**
 * download_as_image.cjs — 下载白板为图片
 * ENV: WHITEBOARD_ID (必需), OUTPUT_PATH (必需, 输出文件路径)
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const whiteboard_id = process.env.WHITEBOARD_ID;
  const outputPath = process.env.OUTPUT_PATH;
  if (!whiteboard_id) { console.error('ERROR: WHITEBOARD_ID required'); process.exit(1); }
  if (!outputPath) { console.error('ERROR: OUTPUT_PATH required'); process.exit(1); }
  const res = await client.board.v1.whiteboard.downloadAsImage({ path: { whiteboard_id } });
  await res.writeFile(outputPath);
  writeOutput({ path: outputPath });
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
