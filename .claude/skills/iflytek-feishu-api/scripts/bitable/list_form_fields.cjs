const { createClient, getCallOptionsForMode, paginateAll, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();
async function main() {
  const app_token = process.env.APP_TOKEN;
  const table_id = process.env.TABLE_ID;
  const form_id = process.env.FORM_ID;
  if (!app_token) { console.error('ERROR: APP_TOKEN required'); process.exit(1); }
  if (!table_id) { console.error('ERROR: TABLE_ID required'); process.exit(1); }
  if (!form_id) { console.error('ERROR: FORM_ID required'); process.exit(1); }
  const items = await paginateAll(
    (params) => client.bitable.v1.appTableFormField.list({ path: { app_token, table_id, form_id }, params }, userOpt),
    'items'
  );
  writeOutput(items);
}
main().catch(writeError);
