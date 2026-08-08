/**
 * patch_mailgroup.cjs — 更新邮件组
 * ENV: MAILGROUP_ID (必需), INPUT_JSON (必需)
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const mailgroup_id = process.env.MAILGROUP_ID;
  if (!mailgroup_id) { console.error('ERROR: MAILGROUP_ID required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.mail.v1.mailgroup.patch({ path: { mailgroup_id }, data: input });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
