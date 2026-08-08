/**
 * search_events.cjs — 搜索日程
 * ENV: CALENDAR_ID (必需), INPUT_JSON (必需, JSON文件路径, {query})
 */
const { createClient, readJsonInput, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const calendar_id = process.env.CALENDAR_ID;
  if (!calendar_id) { console.error('ERROR: CALENDAR_ID required'); process.exit(1); }
  const input = readJsonInput();
  const items = await paginateAll((pageToken, pageSize) =>
    client.calendar.v4.calendarEvent.search({
      path: { calendar_id },
      data: input,
      params: {
        page_size: pageSize,
        ...(pageToken ? { page_token: pageToken } : {}),
      },
    })
  );
  writeOutput(items);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
