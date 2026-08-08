/**
 * list_freebusy.cjs — 查询忙闲信息
 * ENV: INPUT_JSON (必需, JSON文件路径, {time_min, time_max, user_id})
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.calendar.v4.freebusy.list({ data: input });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
