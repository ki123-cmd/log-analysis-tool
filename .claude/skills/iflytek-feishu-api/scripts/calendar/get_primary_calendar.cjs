/**
 * get_primary_calendar.cjs — 获取主日历
 * ENV: (无)
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const res = await client.calendar.v4.calendar.primary();
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
