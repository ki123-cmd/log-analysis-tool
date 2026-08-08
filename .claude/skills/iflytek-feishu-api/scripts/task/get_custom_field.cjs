/**
 * get_custom_field.cjs — 获取自定义字段详情
 * ENV: CUSTOM_FIELD_GUID (必需)
 *
 * SDK: client.task.v2.customField.get
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const customFieldGuid = process.env.CUSTOM_FIELD_GUID;
  if (!customFieldGuid) { console.error('ERROR: CUSTOM_FIELD_GUID required'); process.exit(1); }
  const res = await client.task.v2.customField.get({
    path: { custom_field_guid: customFieldGuid },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
