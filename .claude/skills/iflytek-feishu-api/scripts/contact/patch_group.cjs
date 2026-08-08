/**
 * patch_group.cjs — 修改用户组
 * ENV: GROUP_ID (必需), INPUT_JSON (必需, JSON文件路径)
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const group_id = process.env.GROUP_ID;
  if (!group_id) { console.error('ERROR: GROUP_ID required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.contact.v3.group.patch({
    path: { group_id },
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
