/**
 * list_members.cjs — 获取文档协作者列表
 * ENV: DOC_TOKEN (必需), DOC_TYPE (可选, 默认 doc), IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.drive.v1.permissionMember.list
 */
const { createClient, getCallOptionsForMode, paginateAll, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const docToken = process.env.DOC_TOKEN;
  if (!docToken) { console.error('ERROR: DOC_TOKEN required'); process.exit(1); }
  const docType = process.env.DOC_TYPE || 'doc';
  const items = await paginateAll((pageToken, pageSize) =>
    client.drive.v1.permissionMember.list({
      path: { token: docToken },
      params: { type: docType, page_size: pageSize, page_token: pageToken },
    }, userOpt)
  , 'items');
  writeOutput({ total: items.length, members: items });
}
main().catch(writeError);
