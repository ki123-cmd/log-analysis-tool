/**
 * create_attendees.cjs — 添加日程参与人
 * ENV: CALENDAR_ID (必需), EVENT_ID (必需), INPUT_JSON (必需, JSON文件路径, {attendees:[]})
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const calendar_id = process.env.CALENDAR_ID;
  const event_id = process.env.EVENT_ID;
  if (!calendar_id) { console.error('ERROR: CALENDAR_ID required'); process.exit(1); }
  if (!event_id) { console.error('ERROR: EVENT_ID required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.calendar.v4.calendarEventAttendee.create({
    path: { calendar_id, event_id },
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
