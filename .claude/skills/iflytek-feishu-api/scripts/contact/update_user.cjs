/**
 * update_user.cjs — 更新用户所有信息
 * ENV: USER_ID (必需), INPUT_JSON (必需, JSON文件路径)
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const user_id = process.env.USER_ID;
  if (!user_id) { console.error('ERROR: USER_ID required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.contact.v3.user.update({
    path: { user_id },
    data: input,
    params: { user_id_type: 'open_id' },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
