const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();
async function main() {
  const app_token = process.env.APP_TOKEN;
  const table_id = process.env.TABLE_ID;
  const form_id = process.env.FORM_ID;
  const field_id = process.env.FIELD_ID;
  if (!app_token) { console.error('ERROR: APP_TOKEN required'); process.exit(1); }
  if (!table_id) { console.error('ERROR: TABLE_ID required'); process.exit(1); }
  if (!form_id) { console.error('ERROR: FORM_ID required'); process.exit(1); }
  if (!field_id) { console.error('ERROR: FIELD_ID required'); process.exit(1); }
  const input = readJsonInput();
  if (!input) { console.error('ERROR: INPUT_JSON required'); process.exit(1); }
  const res = await client.bitable.v1.appTableFormField.patch({ path: { app_token, table_id, form_id, field_id }, data: input }, userOpt);
  writeOutput(res?.data?.field);
}
main().catch(writeError);
