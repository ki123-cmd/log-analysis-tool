/**
 * create_card.cjs — 创建卡片
 * ENV: INPUT_JSON (必需, {type, data:{...}})
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.cardkit.v1.card.create({ data: input });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
