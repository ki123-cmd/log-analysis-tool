/**
 * patch_message.cjs — 局部更新消息
 * ENV: MESSAGE_ID (必需), INPUT_JSON (JSON 文件路径)
 *
 * SDK: client.im.v1.message.patch
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const messageId = process.env.MESSAGE_ID;
  if (!messageId) { console.error('ERROR: MESSAGE_ID required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.im.v1.message.patch({
    path: { message_id: messageId },
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
