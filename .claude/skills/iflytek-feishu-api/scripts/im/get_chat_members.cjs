/**
 * get_chat_members.cjs — 获取群成员列表
 * ENV: CHAT_ID (必需)
 *
 * SDK: client.im.v1.chatMembers.get with paginateAll
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const chatId = process.env.CHAT_ID;
  if (!chatId) { console.error('ERROR: CHAT_ID required'); process.exit(1); }
  const items = await paginateAll((pageToken) =>
    client.im.v1.chatMembers.get({
      path: { chat_id: chatId },
      params: { page_size: 100, page_token: pageToken },
    })
  , 'items', 100);
  writeOutput({ total: items.length, items });
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
