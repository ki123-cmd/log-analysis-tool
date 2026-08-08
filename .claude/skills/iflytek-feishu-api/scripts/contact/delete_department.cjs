/**
 * delete_department.cjs — 删除部门
 * ENV: DEPARTMENT_ID (必需)
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const department_id = process.env.DEPARTMENT_ID;
  if (!department_id) { console.error('ERROR: DEPARTMENT_ID required'); process.exit(1); }
  const res = await client.contact.v3.department.delete({
    path: { department_id },
    params: { department_id_type: 'open_department_id' },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
