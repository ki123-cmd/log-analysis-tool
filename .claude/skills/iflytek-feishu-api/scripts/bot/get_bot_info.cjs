/**
 * get_bot_info.cjs — 获取机器人信息
 * ENV: (无需参数)
 *
 * WARNING: client.bot namespace is empty in the current SDK version.
 * The bot.v3.botInfo.get method does not exist.
 * This script will fail at runtime.
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  console.error(JSON.stringify({ error: 'bot.v3.botInfo.get is not available — the bot namespace is empty in this SDK version.' }));
  process.exit(1);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
