/**
 * list_mailgroups.cjs — 列出所有邮件组（自动分页）
 * ENV: (无需参数)
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const items = await paginateAll(
    (pageToken, pageSize) => client.mail.v1.mailgroup.list({
      params: { page_size: pageSize, page_token: pageToken },
    }),
    'items',
  );
  writeOutput(items);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
