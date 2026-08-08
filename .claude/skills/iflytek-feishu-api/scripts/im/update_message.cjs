/**
 * update_message.cjs — 编辑消息
 * ENV: MESSAGE_ID (必需), MSG_TYPE (text/post/interactive), CONTENT (JSON string)
 *
 * SDK: client.im.v1.message.update
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const messageId = process.env.MESSAGE_ID;
  const msgType = process.env.MSG_TYPE || 'text';
  const content = process.env.CONTENT;
  if (!messageId) { console.error('ERROR: MESSAGE_ID required'); process.exit(1); }
  if (!content) { console.error('ERROR: CONTENT required'); process.exit(1); }
  const res = await client.im.v1.message.update({
    path: { message_id: messageId },
    data: { msg_type: msgType, content },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
