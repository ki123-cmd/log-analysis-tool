/**
 * create_task.cjs — 创建任务
 * ENV: INPUT_JSON (必需, JSON文件路径, 包含 summary, description 等)
 *
 * SDK: client.task.v2.task.create
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.task.v2.task.create({
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
