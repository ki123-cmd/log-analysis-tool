/**
 * forward_message.cjs — 转发消息
 * ENV: MESSAGE_ID (必需), RECEIVE_ID (必需), RECEIVE_ID_TYPE (chat_id/open_id/email)
 *
 * SDK: client.im.v1.message.forward
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const messageId = process.env.MESSAGE_ID;
  const receiveId = process.env.RECEIVE_ID;
  const receiveIdType = process.env.RECEIVE_ID_TYPE || 'chat_id';
  if (!messageId) { console.error('ERROR: MESSAGE_ID required'); process.exit(1); }
  if (!receiveId) { console.error('ERROR: RECEIVE_ID required'); process.exit(1); }
  const res = await client.im.v1.message.forward({
    path: { message_id: messageId },
    params: { receive_id_type: receiveIdType },
    data: { receive_id: receiveId },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
