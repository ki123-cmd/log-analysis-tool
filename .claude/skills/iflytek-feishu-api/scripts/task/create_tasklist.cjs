/**
 * create_tasklist.cjs — 创建任务清单
 * ENV: INPUT_JSON (必需, JSON文件路径, 包含 name)
 *
 * SDK: client.task.v2.tasklist.create
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.task.v2.tasklist.create({
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
