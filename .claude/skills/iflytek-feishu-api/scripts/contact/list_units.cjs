/**
 * list_units.cjs — 获取单位列表
 * ENV: (无)
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const items = await paginateAll((pageToken, pageSize) =>
    client.contact.v3.unit.list({
      params: {
        page_size: pageSize,
        ...(pageToken ? { page_token: pageToken } : {}),
      },
    })
  , 'unitlist');
  writeOutput(items);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
