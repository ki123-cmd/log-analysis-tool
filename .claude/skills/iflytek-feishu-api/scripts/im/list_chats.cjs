/**
 * list_chats.cjs — 获取机器人所在的群列表
 * ENV: (无必需参数)
 *
 * SDK: client.im.v1.chat.list with paginateAll
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const items = await paginateAll((pageToken) =>
    client.im.v1.chat.list({
      params: { page_size: 100, page_token: pageToken },
    })
  , 'items', 100);
  writeOutput({ total: items.length, items });
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
