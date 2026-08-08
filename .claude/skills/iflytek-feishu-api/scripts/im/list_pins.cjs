/**
 * list_pins.cjs — 获取群内 Pin 消息列表
 * ENV: CHAT_ID (必需)
 *
 * SDK: client.im.v1.pin.list with paginateAll
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const chatId = process.env.CHAT_ID;
  if (!chatId) { console.error('ERROR: CHAT_ID required'); process.exit(1); }
  const items = await paginateAll((pageToken) =>
    client.im.v1.pin.list({
      params: { chat_id: chatId, page_size: 100, page_token: pageToken },
    })
  , 'items', 100);
  writeOutput({ total: items.length, items });
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
