/**
 * get_card.cjs — 获取卡片信息
 * ENV: CARD_ID (必需)
 *
 * WARNING: client.cardkit.v1.card.get does NOT exist in the current SDK.
 * Available card methods: batchUpdate, create, idConvert, settings, update.
 * This script will fail at runtime.
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const card_id = process.env.CARD_ID;
  if (!card_id) { console.error('ERROR: CARD_ID required'); process.exit(1); }
  console.error(JSON.stringify({ error: 'card.get is not available in this SDK version. Available methods: batchUpdate, create, idConvert, settings, update.' }));
  process.exit(1);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
