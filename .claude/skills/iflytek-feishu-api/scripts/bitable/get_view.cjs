const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();
async function main() {
  const app_token = process.env.APP_TOKEN;
  const table_id = process.env.TABLE_ID;
  const view_id = process.env.VIEW_ID;
  if (!app_token) { console.error('ERROR: APP_TOKEN required'); process.exit(1); }
  if (!table_id) { console.error('ERROR: TABLE_ID required'); process.exit(1); }
  if (!view_id) { console.error('ERROR: VIEW_ID required'); process.exit(1); }
  const res = await client.bitable.v1.appTableView.get({ path: { app_token, table_id, view_id } }, userOpt);
  writeOutput(res?.data?.view);
}
main().catch(writeError);
