/**
 * delete_user.cjs — 删除用户
 * ENV: USER_ID (必需)
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const user_id = process.env.USER_ID;
  if (!user_id) { console.error('ERROR: USER_ID required'); process.exit(1); }
  const res = await client.contact.v3.user.delete({
    path: { user_id },
    params: { user_id_type: 'open_id' },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
