/**
 * copy_file.cjs — 复制文件
 * ENV: FILE_TOKEN (必需)
 *      NAME (可选, 副本名称; 缺省时自动取源文件标题拼 "<标题>（备份 YYYY-MM-DD）")
 *      TYPE (可选, 源文件类型: docx/doc/sheet/bitable/file, 默认按 token 前缀推断)
 *      FOLDER_TOKEN (可选, 目标文件夹)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.drive.v1.file.copy, client.drive.v1.meta.batchQuery (用于推导默认 NAME)
 */
const { createClient, getCallOptionsForMode, resolveFolderToken, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

function inferType(token) {
  if (token.startsWith('sht')) return 'sheet';
  if (token.startsWith('bas')) return 'bitable';
  if (token.startsWith('box')) return 'file';
  return 'docx';
}

function todayStamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

async function resolveDefaultName(fileToken, type) {
  const res = await client.drive.v1.meta.batchQuery({
    data: { request_docs: [{ doc_token: fileToken, doc_type: type }] },
  }, userOpt);
  const title = res?.data?.metas?.[0]?.title?.trim();
  const base = title && title.length > 0 ? title : '未命名';
  return `${base}（备份 ${todayStamp()}）`;
}

async function main() {
  const fileToken = process.env.FILE_TOKEN;
  if (!fileToken) { console.error('ERROR: FILE_TOKEN required'); process.exit(1); }
  const type = process.env.TYPE || inferType(fileToken);
  const name = process.env.NAME || await resolveDefaultName(fileToken, type);
  const data = { name, type };
  const folderToken = resolveFolderToken(process.env.FOLDER_TOKEN);
  if (folderToken) data.folder_token = folderToken;
  const res = await client.drive.v1.file.copy({
    path: { file_token: fileToken },
    data,
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
