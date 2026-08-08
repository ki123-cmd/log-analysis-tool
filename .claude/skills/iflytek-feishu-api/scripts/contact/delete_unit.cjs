/**
 * delete_unit.cjs — 删除单位
 * ENV: UNIT_ID (必需)
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const unit_id = process.env.UNIT_ID;
  if (!unit_id) { console.error('ERROR: UNIT_ID required'); process.exit(1); }
  const res = await client.contact.v3.unit.delete({ path: { unit_id } });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
