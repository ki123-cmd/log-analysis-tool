/**
 * remove_chat_members.cjs — 移除群成员
 * ENV: CHAT_ID (必需), INPUT_JSON (JSON 文件路径, {id_list: [...]})
 *
 * SDK: client.im.v1.chatMembers.delete
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const chatId = process.env.CHAT_ID;
  if (!chatId) { console.error('ERROR: CHAT_ID required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.im.v1.chatMembers.delete({
    path: { chat_id: chatId },
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
