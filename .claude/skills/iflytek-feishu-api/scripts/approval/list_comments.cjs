/**
 * list_comments.cjs — 获取审批实例评论列表
 * ENV: INSTANCE_ID (必需)
 *
 * SDK: client.approval.v4.instanceComment.list with paginateAll
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const instanceId = process.env.INSTANCE_ID;
  if (!instanceId) { console.error('ERROR: INSTANCE_ID required'); process.exit(1); }
  const items = await paginateAll((pageToken, pageSize) =>
    client.approval.v4.instanceComment.list({
      path: { instance_id: instanceId },
      params: {
        page_size: pageSize,
        page_token: pageToken,
      },
    })
  , 'items');
  writeOutput({ total: items.length, items });
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
