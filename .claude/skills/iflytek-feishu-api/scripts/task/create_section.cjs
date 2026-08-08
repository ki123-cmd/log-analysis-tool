/**
 * create_section.cjs — 创建任务清单分组
 * ENV: INPUT_JSON (必需, JSON文件路径, 包含 name, resource_type, resource_id)
 *
 * SDK: client.task.v2.section.create
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.task.v2.section.create({
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
