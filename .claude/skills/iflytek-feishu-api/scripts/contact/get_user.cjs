/**
 * get_user.cjs — 获取单个用户信息
 * ENV: USER_ID (必需), USER_ID_TYPE (可选, 默认 open_id)
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const user_id = process.env.USER_ID;
  if (!user_id) { console.error('ERROR: USER_ID required'); process.exit(1); }
  const user_id_type = process.env.USER_ID_TYPE || 'open_id';
  const res = await client.contact.v3.user.get({
    path: { user_id },
    params: { user_id_type },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
