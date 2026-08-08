/**
 * create_unit.cjs — 创建单位
 * ENV: INPUT_JSON (必需, JSON文件路径)
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.contact.v3.unit.create({ data: input });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
