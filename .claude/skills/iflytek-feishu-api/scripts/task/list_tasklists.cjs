/**
 * list_tasklists.cjs — 获取任务清单列表
 * ENV: (无必需参数)
 *
 * SDK: client.task.v2.tasklist.list with paginateAll
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const items = await paginateAll((pageToken, pageSize) =>
    client.task.v2.tasklist.list({
      params: {
        page_size: pageSize,
        page_token: pageToken,
      },
    })
  , 'items');
  writeOutput({ total: items.length, items });
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
