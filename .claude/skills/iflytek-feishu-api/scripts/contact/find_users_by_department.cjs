/**
 * find_users_by_department.cjs — 获取部门下用户列表
 * ENV: DEPARTMENT_ID (必需)
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const department_id = process.env.DEPARTMENT_ID;
  if (!department_id) { console.error('ERROR: DEPARTMENT_ID required'); process.exit(1); }
  const items = await paginateAll((pageToken, pageSize) =>
    client.contact.v3.user.findByDepartment({
      params: {
        department_id,
        user_id_type: 'open_id',
        department_id_type: 'open_department_id',
        page_size: pageSize,
        ...(pageToken ? { page_token: pageToken } : {}),
      },
    })
  );
  writeOutput(items);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
