/**
 * create_acl.cjs — 创建日历访问控制
 * ENV: CALENDAR_ID (必需), INPUT_JSON (必需, JSON文件路径, {role, scope})
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const calendar_id = process.env.CALENDAR_ID;
  if (!calendar_id) { console.error('ERROR: CALENDAR_ID required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.calendar.v4.calendarAcl.create({
    path: { calendar_id },
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
