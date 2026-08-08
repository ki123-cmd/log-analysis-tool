/**
 * delete_group.cjs — 删除用户组
 * ENV: GROUP_ID (必需)
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const group_id = process.env.GROUP_ID;
  if (!group_id) { console.error('ERROR: GROUP_ID required'); process.exit(1); }
  const res = await client.contact.v3.group.delete({ path: { group_id } });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
