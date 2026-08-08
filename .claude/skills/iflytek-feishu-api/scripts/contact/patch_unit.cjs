/**
 * patch_unit.cjs — 修改单位信息
 * ENV: UNIT_ID (必需), INPUT_JSON (必需, JSON文件路径)
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const unit_id = process.env.UNIT_ID;
  if (!unit_id) { console.error('ERROR: UNIT_ID required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.contact.v3.unit.patch({
    path: { unit_id },
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
