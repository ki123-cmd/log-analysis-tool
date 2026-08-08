/**
 * batch_get_user_id.cjs — 通过邮箱或手机号批量获取用户ID
 * ENV: INPUT_JSON (必需, JSON文件路径, {emails:[], mobiles:[]})
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.contact.v3.user.batchGetId({
    data: input,
    params: { user_id_type: 'open_id' },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
