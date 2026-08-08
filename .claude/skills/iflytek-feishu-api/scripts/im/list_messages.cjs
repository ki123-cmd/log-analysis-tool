/**
 * list_messages.cjs — 获取会话历史消息
 * ENV: CONTAINER_ID (必需), CONTAINER_ID_TYPE (可选, 默认 chat)
 *
 * SDK: client.im.v1.message.list with paginateAll
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const containerId = process.env.CONTAINER_ID;
  const containerIdType = process.env.CONTAINER_ID_TYPE || 'chat';
  if (!containerId) { console.error('ERROR: CONTAINER_ID required'); process.exit(1); }
  const items = await paginateAll((pageToken) =>
    client.im.v1.message.list({
      params: {
        container_id_type: containerIdType,
        container_id: containerId,
        page_size: 50,
        page_token: pageToken,
      },
    })
  , 'items', 50);
  writeOutput({ total: items.length, items });
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
