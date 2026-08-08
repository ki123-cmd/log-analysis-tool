/**
 * list_space_members.cjs — 获取知识空间成员列表
 * ENV: SPACE_ID (必需)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.wiki.v2.spaceMember.list with paginateAll
 */
const { createClient, getCallOptionsForMode, paginateAll, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spaceId = process.env.SPACE_ID;
  if (!spaceId) { console.error('ERROR: SPACE_ID required'); process.exit(1); }
  const items = await paginateAll((pageToken, pageSize) =>
    client.wiki.v2.spaceMember.list({
      path: { space_id: spaceId },
      params: { page_size: pageSize, page_token: pageToken },
    }, userOpt)
  , 'members', 50);
  writeOutput({ total: items.length, members: items });
}
main().catch(writeError);
