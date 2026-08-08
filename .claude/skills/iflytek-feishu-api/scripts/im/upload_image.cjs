/**
 * upload_image.cjs — 上传图片
 * ENV: IMAGE_PATH (必需, 本地图片路径), IMAGE_TYPE (可选, 默认 message)
 *
 * SDK: client.im.v1.image.create
 */
const fs = require('fs');
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const imagePath = process.env.IMAGE_PATH;
  const imageType = process.env.IMAGE_TYPE || 'message';
  if (!imagePath) { console.error('ERROR: IMAGE_PATH required'); process.exit(1); }
  const res = await client.im.v1.image.create({
    data: { image_type: imageType, image: fs.createReadStream(imagePath) },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
