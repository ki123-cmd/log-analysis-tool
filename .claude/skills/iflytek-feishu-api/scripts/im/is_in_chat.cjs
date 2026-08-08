/**
 * is_in_chat.cjs — 判断机器人是否在群中
 * ENV: CHAT_ID (必需)
 *
 * SDK: client.im.v1.chatMembers.isInChat
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const chatId = process.env.CHAT_ID;
  if (!chatId) { console.error('ERROR: CHAT_ID required'); process.exit(1); }
  const res = await client.im.v1.chatMembers.isInChat({
    path: { chat_id: chatId },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
