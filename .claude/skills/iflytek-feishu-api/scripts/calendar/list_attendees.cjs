/**
 * list_attendees.cjs — 获取日程参与人列表
 * ENV: CALENDAR_ID (必需), EVENT_ID (必需)
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const calendar_id = process.env.CALENDAR_ID;
  const event_id = process.env.EVENT_ID;
  if (!calendar_id) { console.error('ERROR: CALENDAR_ID required'); process.exit(1); }
  if (!event_id) { console.error('ERROR: EVENT_ID required'); process.exit(1); }
  const items = await paginateAll((pageToken, pageSize) =>
    client.calendar.v4.calendarEventAttendee.list({
      path: { calendar_id, event_id },
      params: {
        page_size: pageSize,
        ...(pageToken ? { page_token: pageToken } : {}),
      },
    })
  );
  writeOutput(items);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
