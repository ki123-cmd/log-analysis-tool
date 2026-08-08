/**
 * batch_get_users.cjs — 批量获取用户信息
 * ENV: INPUT_JSON (必需, JSON文件路径, {user_ids:[]})
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.contact.v3.user.batch({
    params: {
      user_ids: input.user_ids,
      user_id_type: 'open_id',
    },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
