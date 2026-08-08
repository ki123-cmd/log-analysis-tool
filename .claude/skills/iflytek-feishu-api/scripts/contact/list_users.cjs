/**
 * list_users.cjs — 获取用户列表
 * ENV: DEPARTMENT_ID (可选)
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const department_id = process.env.DEPARTMENT_ID || '0';
  const items = await paginateAll((pageToken, pageSize) =>
    client.contact.v3.user.list({
      params: {
        department_id,
        user_id_type: 'open_id',
        page_size: pageSize,
        ...(pageToken ? { page_token: pageToken } : {}),
      },
    })
  );
  writeOutput(items);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
