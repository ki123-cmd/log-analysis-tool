/**
 * get_image.cjs — 下载图片
 * ENV: IMAGE_KEY (必需), OUTPUT_PATH (必需, 保存路径)
 *
 * SDK: client.im.v1.image.get — stream to file
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const imageKey = process.env.IMAGE_KEY;
  const outputPath = process.env.OUTPUT_PATH;
  if (!imageKey) { console.error('ERROR: IMAGE_KEY required'); process.exit(1); }
  if (!outputPath) { console.error('ERROR: OUTPUT_PATH required'); process.exit(1); }
  const res = await client.im.v1.image.get({
    path: { image_key: imageKey },
  });
  await res.writeFile(outputPath);
  writeOutput({ image_key: imageKey, path: outputPath });
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
