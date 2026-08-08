/**
 * update_announcement.cjs — 更新群公告
 * ENV: CHAT_ID (必需), INPUT_JSON (JSON 文件路径, {revision, requests})
 *
 * SDK: client.im.v1.chatAnnouncement.patch
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const chatId = process.env.CHAT_ID;
  if (!chatId) { console.error('ERROR: CHAT_ID required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.im.v1.chatAnnouncement.patch({
    path: { chat_id: chatId },
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
