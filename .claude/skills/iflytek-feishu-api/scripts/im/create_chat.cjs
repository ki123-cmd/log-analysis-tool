/**
 * create_chat.cjs — 创建群聊
 * ENV: INPUT_JSON (JSON 文件路径, {name, chat_mode?, chat_type?})
 *
 * SDK: client.im.v1.chat.create
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.im.v1.chat.create({
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
