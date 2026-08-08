/**
 * create_mailgroup.cjs — 创建邮件组
 * ENV: INPUT_JSON (必需, {email, name, ...})
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.mail.v1.mailgroup.create({ data: input });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
