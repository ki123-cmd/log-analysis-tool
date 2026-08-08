/**
 * list_group_members.cjs — 获取用户组成员列表
 * ENV: GROUP_ID (必需)
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const group_id = process.env.GROUP_ID;
  if (!group_id) { console.error('ERROR: GROUP_ID required'); process.exit(1); }
  const items = await paginateAll((pageToken, pageSize) =>
    client.contact.v3.groupMember.simplelist({
      path: { group_id },
      params: {
        page_size: pageSize,
        ...(pageToken ? { page_token: pageToken } : {}),
      },
    })
  , 'memberlist');
  writeOutput(items);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
