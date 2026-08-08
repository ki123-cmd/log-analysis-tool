/**
 * list_attachments.cjs — 获取任务附件列表
 * ENV: INPUT_JSON (可选, JSON文件路径, 包含 resource_type, resource_id 等过滤条件)
 *
 * SDK: client.task.v2.attachment.list with paginateAll
 */
const { createClient, readJsonInput, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  let filter = {};
  if (process.env.INPUT_JSON) {
    filter = readJsonInput();
  }
  const items = await paginateAll((pageToken, pageSize) =>
    client.task.v2.attachment.list({
      params: {
        ...filter,
        page_size: pageSize,
        page_token: pageToken,
      },
    })
  , 'items');
  writeOutput({ total: items.length, items });
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
