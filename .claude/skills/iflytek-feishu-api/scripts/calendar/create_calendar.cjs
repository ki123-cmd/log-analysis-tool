/**
 * create_calendar.cjs — 创建日历
 * ENV: INPUT_JSON (必需, JSON文件路径, {summary, description})
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.calendar.v4.calendar.create({ data: input });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
