/**
 * create_timeoff.cjs — 创建请假日程
 * ENV: INPUT_JSON (必需, JSON文件路径, {user_id, timezone, start_time, end_time, title})
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.calendar.v4.timeoffEvent.create({ data: input });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
