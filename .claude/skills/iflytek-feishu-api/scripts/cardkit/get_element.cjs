/**
 * get_element.cjs — 获取卡片元素内容
 * ENV: CARD_ID (必需), ELEMENT_ID (必需)
 *
 * NOTE: cardElement.get does not exist; using cardElement.content instead.
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const card_id = process.env.CARD_ID;
  const element_id = process.env.ELEMENT_ID;
  if (!card_id) { console.error('ERROR: CARD_ID required'); process.exit(1); }
  if (!element_id) { console.error('ERROR: ELEMENT_ID required'); process.exit(1); }
  const res = await client.cardkit.v1.cardElement.content({ path: { card_id, element_id } });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
