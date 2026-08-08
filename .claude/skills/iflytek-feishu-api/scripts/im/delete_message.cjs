/**
 * delete_message.cjs — 撤回消息
 * ENV: MESSAGE_ID (必需)
 *
 * SDK: client.im.v1.message.delete
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const messageId = process.env.MESSAGE_ID;
  if (!messageId) { console.error('ERROR: MESSAGE_ID required'); process.exit(1); }
  const res = await client.im.v1.message.delete({
    path: { message_id: messageId },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
