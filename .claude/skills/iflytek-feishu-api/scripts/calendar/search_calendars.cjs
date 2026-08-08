/**
 * search_calendars.cjs — 搜索日历
 * ENV: QUERY (必需)
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const query = process.env.QUERY;
  if (!query) { console.error('ERROR: QUERY required'); process.exit(1); }
  const items = await paginateAll((pageToken, pageSize) =>
    client.calendar.v4.calendar.search({
      data: { query },
      params: {
        page_size: pageSize,
        ...(pageToken ? { page_token: pageToken } : {}),
      },
    })
  );
  writeOutput(items);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
