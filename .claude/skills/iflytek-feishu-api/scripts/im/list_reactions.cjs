/**
 * list_reactions.cjs — 获取消息表情回复列表
 * ENV: MESSAGE_ID (必需)
 *
 * SDK: client.im.v1.messageReaction.list with paginateAll
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const messageId = process.env.MESSAGE_ID;
  if (!messageId) { console.error('ERROR: MESSAGE_ID required'); process.exit(1); }
  const items = await paginateAll((pageToken) =>
    client.im.v1.messageReaction.list({
      path: { message_id: messageId },
      params: { page_size: 100, page_token: pageToken },
    })
  , 'items', 100);
  writeOutput({ total: items.length, items });
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
