/**
 * search_chats.cjs — 搜索群聊
 * ENV: QUERY (必需, 搜索关键词)
 *
 * SDK: client.im.v1.chat.search with paginateAll
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const query = process.env.QUERY;
  if (!query) { console.error('ERROR: QUERY required'); process.exit(1); }
  const items = await paginateAll((pageToken) =>
    client.im.v1.chat.search({
      params: { query, page_size: 100, page_token: pageToken },
    })
  , 'items', 100);
  writeOutput({ total: items.length, items });
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
