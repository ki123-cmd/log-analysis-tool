/**
 * create_instance.cjs — 创建审批实例
 * ENV: INPUT_JSON (必需, JSON文件路径, 包含 approval_code, form 等)
 *
 * SDK: client.approval.v4.instance.create
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.approval.v4.instance.create({
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
