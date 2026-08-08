/**
 * send_message.cjs — 发送消息
 * ENV: RECEIVE_ID (必需), RECEIVE_ID_TYPE (chat_id/open_id/email), MSG_TYPE (text/post/interactive), CONTENT (JSON string)
 *
 * SDK: client.im.v1.message.create
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const receiveId = process.env.RECEIVE_ID;
  const receiveIdType = process.env.RECEIVE_ID_TYPE || 'chat_id';
  const msgType = process.env.MSG_TYPE || 'text';
  const content = process.env.CONTENT;
  if (!receiveId) { console.error('ERROR: RECEIVE_ID required'); process.exit(1); }
  if (!content) { console.error('ERROR: CONTENT required'); process.exit(1); }
  const res = await client.im.v1.message.create({
    params: { receive_id_type: receiveIdType },
    data: { receive_id: receiveId, msg_type: msgType, content },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
