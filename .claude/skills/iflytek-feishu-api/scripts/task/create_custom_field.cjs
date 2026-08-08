/**
 * create_custom_field.cjs — 创建自定义字段
 * ENV: INPUT_JSON (必需, JSON文件路径)
 *
 * SDK: client.task.v2.customField.create
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.task.v2.customField.create({
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
