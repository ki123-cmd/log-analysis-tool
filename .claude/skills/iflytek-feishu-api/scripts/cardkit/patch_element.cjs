/**
 * patch_element.cjs — 更新卡片元素
 * ENV: CARD_ID (必需), ELEMENT_ID (必需), INPUT_JSON (必需)
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const card_id = process.env.CARD_ID;
  const element_id = process.env.ELEMENT_ID;
  if (!card_id) { console.error('ERROR: CARD_ID required'); process.exit(1); }
  if (!element_id) { console.error('ERROR: ELEMENT_ID required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.cardkit.v1.cardElement.patch({ path: { card_id, element_id }, data: input });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
