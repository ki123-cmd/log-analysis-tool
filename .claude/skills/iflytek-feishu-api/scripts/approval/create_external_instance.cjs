/**
 * create_external_instance.cjs — 同步三方审批实例
 * ENV: INPUT_JSON (必需, JSON文件路径)
 *
 * SDK: client.approval.v4.externalInstance.create
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.approval.v4.externalInstance.create({
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
