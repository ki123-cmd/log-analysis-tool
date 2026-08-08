/**
 * get_mailgroup.cjs — 获取邮件组信息
 * ENV: MAILGROUP_ID (必需)
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const mailgroup_id = process.env.MAILGROUP_ID;
  if (!mailgroup_id) { console.error('ERROR: MAILGROUP_ID required'); process.exit(1); }
  const res = await client.mail.v1.mailgroup.get({ path: { mailgroup_id } });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
