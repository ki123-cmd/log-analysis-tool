/**
 * list_department_children.cjs — 获取子部门列表
 * ENV: DEPARTMENT_ID (必需)
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const department_id = process.env.DEPARTMENT_ID;
  if (!department_id) { console.error('ERROR: DEPARTMENT_ID required'); process.exit(1); }
  const items = await paginateAll((pageToken, pageSize) =>
    client.contact.v3.department.children({
      path: { department_id },
      params: {
        department_id_type: 'open_department_id',
        page_size: pageSize,
        ...(pageToken ? { page_token: pageToken } : {}),
      },
    })
  );
  writeOutput(items);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
