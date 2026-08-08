/**
 * get_announcement.cjs — 获取群公告
 * ENV: CHAT_ID (必需)
 *
 * SDK: client.im.v1.chatAnnouncement.get
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const chatId = process.env.CHAT_ID;
  if (!chatId) { console.error('ERROR: CHAT_ID required'); process.exit(1); }
  const res = await client.im.v1.chatAnnouncement.get({
    path: { chat_id: chatId },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
