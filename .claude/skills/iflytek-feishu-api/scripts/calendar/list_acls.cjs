/**
 * list_acls.cjs — 获取日历访问控制列表
 * ENV: CALENDAR_ID (必需)
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const calendar_id = process.env.CALENDAR_ID;
  if (!calendar_id) { console.error('ERROR: CALENDAR_ID required'); process.exit(1); }
  const items = await paginateAll((pageToken, pageSize) =>
    client.calendar.v4.calendarAcl.list({
      path: { calendar_id },
      params: {
        page_size: pageSize,
        ...(pageToken ? { page_token: pageToken } : {}),
      },
    })
  , 'acls');
  writeOutput(items);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
