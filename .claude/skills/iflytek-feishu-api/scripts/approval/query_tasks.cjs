/**
 * query_tasks.cjs — 查询用户的审批任务列表
 * ENV: INPUT_JSON (必需, JSON文件路径, 包含 user_id 等)
 *
 * SDK: client.approval.v4.task.query with paginateAll
 */
const { createClient, readJsonInput, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const items = await paginateAll((pageToken, pageSize) =>
    client.approval.v4.task.query({
      data: { ...input, page_size: pageSize, page_token: pageToken },
    })
  , 'items');
  writeOutput({ total: items.length, items });
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
