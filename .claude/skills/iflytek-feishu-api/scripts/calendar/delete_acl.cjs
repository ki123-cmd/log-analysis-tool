/**
 * delete_acl.cjs — 删除日历访问控制
 * ENV: CALENDAR_ID (必需), ACL_ID (必需)
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const calendar_id = process.env.CALENDAR_ID;
  const acl_id = process.env.ACL_ID;
  if (!calendar_id) { console.error('ERROR: CALENDAR_ID required'); process.exit(1); }
  if (!acl_id) { console.error('ERROR: ACL_ID required'); process.exit(1); }
  const res = await client.calendar.v4.calendarAcl.delete({
    path: { calendar_id, acl_id },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
