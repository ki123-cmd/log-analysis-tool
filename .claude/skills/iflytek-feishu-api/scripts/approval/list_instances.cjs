/**
 * list_instances.cjs — 获取审批实例列表
 * ENV: APPROVAL_CODE (必需)
 *
 * SDK: client.approval.v4.instance.query with paginateAll
 * NOTE: instance.list does not exist; use instance.query instead.
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const approvalCode = process.env.APPROVAL_CODE;
  if (!approvalCode) { console.error('ERROR: APPROVAL_CODE required'); process.exit(1); }
  const items = await paginateAll((pageToken, pageSize) =>
    client.approval.v4.instance.query({
      params: {
        approval_code: approvalCode,
        page_size: pageSize,
        page_token: pageToken,
      },
    })
  , 'items');
  writeOutput({ total: items.length, items });
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
