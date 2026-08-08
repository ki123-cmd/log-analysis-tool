/**
 * insert_image.cjs — 向文档插入图片（三步自动化）
 *
 * 封装飞书 DocX FAQ #3 的三步流程：
 *   1. 创建空 Image Block
 *   2. 上传图片素材到该 Block
 *   3. patch replace_image 设置素材
 *
 * ENV:
 *   DOC_ID    — 必需，目标文档 ID
 *   FILE_PATH — 必需，本地图片文件路径
 *   FILE_NAME — 可选，上传文件名（默认取 FILE_PATH 的 basename）
 *   BLOCK_ID  — 可选，父块 ID（默认 DOC_ID，即文档根）
 *   INDEX     — 可选，插入位置（默认 -1，追加到末尾）
 *   IFLYTEK_AUTH_MODE — 可选: tenant 默认 / user / auto
 *
 * SDK: docx.documentBlockChildren.create + drive.v1.media.uploadAll + docx.v1.documentBlock.patch
 */
const { createClient, getCallOptionsForMode, getRevision, sleep, writeError, writeOutput } = require('../lib/client.cjs');
const fs = require('fs');
const path = require('path');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const docId = process.env.DOC_ID;
  const filePath = process.env.FILE_PATH;
  const fileName = process.env.FILE_NAME || path.basename(filePath);
  const parentBlockId = process.env.BLOCK_ID || docId;
  const index = process.env.INDEX ? Number(process.env.INDEX) : -1;

  if (!docId) { console.error('ERROR: DOC_ID required'); process.exit(1); }
  if (!filePath) { console.error('ERROR: FILE_PATH required'); process.exit(1); }
  if (!fs.existsSync(filePath)) { console.error('ERROR: FILE_PATH does not exist: ' + filePath); process.exit(1); }

  // Step 1: 创建空 Image Block
  const rev1 = await getRevision(client, docId, userOpt);
  const createRes = await client.docx.documentBlockChildren.create({
    path: { document_id: docId, block_id: parentBlockId },
    params: { document_revision_id: rev1 },
    data: { children: [{ block_type: 27, image: {} }], index },
  }, userOpt);
  const imageBlockId = createRes?.data?.children?.[0]?.block_id;
  if (!imageBlockId) {
    console.error('ERROR: Failed to create image block');
    process.exit(1);
  }

  await sleep(200);

  // Step 2: 上传图片素材，parent_node = Image BlockID
  const stat = fs.statSync(filePath);
  const uploadRes = await client.drive.v1.media.uploadAll({
    data: {
      file_name: fileName,
      parent_type: 'docx_image',
      parent_node: imageBlockId,
      size: stat.size,
      file: fs.createReadStream(filePath),
    },
  }, userOpt);
  const fileToken = uploadRes?.data?.file_token || uploadRes?.file_token;
  if (!fileToken) {
    console.error('ERROR: Failed to upload image, no file_token returned');
    process.exit(1);
  }

  await sleep(200);

  // Step 3: patch replace_image 设置素材到 Image Block
  const rev2 = await getRevision(client, docId, userOpt);
  await client.docx.v1.documentBlock.patch({
    path: { document_id: docId, block_id: imageBlockId },
    params: { document_revision_id: rev2 },
    data: { replace_image: { token: fileToken } },
  }, userOpt);

  writeOutput({
    block_id: imageBlockId,
    file_token: fileToken,
    document_id: docId,
    url: `https://yf2ljykclb.xfchat.iflytek.com/docx/${docId}`,
    hints: {
      insert_another: `DOC_ID='${docId}' FILE_PATH='另一张图.png' node scripts/docx/insert_image.cjs`,
      write_content: `DOC_ID='${docId}' node scripts/docx/write_document.cjs  (也支持 image 类型混排)`,
    },
  });
}
main().catch(writeError);
