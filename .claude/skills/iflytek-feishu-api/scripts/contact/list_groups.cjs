/**
 * list_groups.cjs — 获取用户组列表
 * ENV: (无)
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const items = await paginateAll((pageToken, pageSize) =>
    client.contact.v3.group.simplelist({
      params: {
        page_size: pageSize,
        ...(pageToken ? { page_token: pageToken } : {}),
      },
    })
  , 'grouplist');
  writeOutput(items);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
