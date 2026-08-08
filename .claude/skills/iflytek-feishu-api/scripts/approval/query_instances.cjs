/**
 * query_instances.cjs — 批量获取审批实例ID
 * ENV: INPUT_JSON (必需, JSON文件路径, 包含 user_id, approval_code 等)
 *
 * SDK: client.approval.v4.instance.query
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.approval.v4.instance.query({
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
