/**
 * create_user.cjs — 创建用户
 * ENV: INPUT_JSON (必需, JSON文件路径)
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.contact.v3.user.create({
    data: input,
    params: { user_id_type: 'open_id' },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
