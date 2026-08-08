/**
 * insert_file.cjs — 向文档插入文件/附件（三步自动化）
 *
 * 封装飞书 DocX FAQ #4 的三步流程：
 *   1. 创建空 File Block
 *   2. 上传文件素材到该 Block
 *   3. patch replace_file 设置素材
 *
 * 注意: File Block 创建后会被 View Block(type 33) 包裹，
 *       上传时 parent_node 应使用 File Block ID（在 View Block 的 children 中）。
 *
 * ENV:
 *   DOC_ID    — 必需，目标文档 ID
 *   FILE_PATH — 必需，本地文件路径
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

  // Step 1: 创建空 File Block（API 返回 View Block 包裹 File Block）
  const rev1 = await getRevision(client, docId, userOpt);
  const createRes = await client.docx.documentBlockChildren.create({
    path: { document_id: docId, block_id: parentBlockId },
    params: { document_revision_id: rev1 },
    data: { children: [{ block_type: 23, file: { token: '' } }], index },
  }, userOpt);
  // View Block(type 33) 包裹 File Block，File Block ID 在 children 中
  const viewBlock = createRes?.data?.children?.[0];
  const fileBlockId = viewBlock?.children?.[0] || viewBlock?.block_id;
  if (!fileBlockId) {
    console.error('ERROR: Failed to create file block');
    process.exit(1);
  }

  await sleep(200);

  // Step 2: 上传文件素材，parent_node = File BlockID, parent_type = docx_file
  const stat = fs.statSync(filePath);
  const uploadRes = await client.drive.v1.media.uploadAll({
    data: {
      file_name: fileName,
      parent_type: 'docx_file',
      parent_node: fileBlockId,
      size: stat.size,
      file: fs.createReadStream(filePath),
    },
  }, userOpt);
  const fileToken = uploadRes?.data?.file_token || uploadRes?.file_token;
  if (!fileToken) {
    console.error('ERROR: Failed to upload file, no file_token returned');
    process.exit(1);
  }

  await sleep(200);

  // Step 3: patch replace_file 设置素材到 File Block
  const rev2 = await getRevision(client, docId, userOpt);
  await client.docx.v1.documentBlock.patch({
    path: { document_id: docId, block_id: fileBlockId },
    params: { document_revision_id: rev2 },
    data: { replace_file: { token: fileToken } },
  }, userOpt);

  writeOutput({
    block_id: fileBlockId,
    view_block_id: viewBlock?.block_id,
    file_token: fileToken,
    document_id: docId,
    url: `https://yf2ljykclb.xfchat.iflytek.com/docx/${docId}`,
    hints: {
      insert_another: `DOC_ID='${docId}' FILE_PATH='另一个文件.pdf' node scripts/docx/insert_file.cjs`,
      write_content: `DOC_ID='${docId}' node scripts/docx/write_document.cjs  (也支持 file 类型混排)`,
    },
  });
}
main().catch(writeError);
