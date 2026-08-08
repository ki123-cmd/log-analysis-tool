/**
 * update_department.cjs — 更新部门所有信息
 * ENV: DEPARTMENT_ID (必需), INPUT_JSON (必需, JSON文件路径)
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const department_id = process.env.DEPARTMENT_ID;
  if (!department_id) { console.error('ERROR: DEPARTMENT_ID required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.contact.v3.department.update({
    path: { department_id },
    data: input,
    params: { department_id_type: 'open_department_id' },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
