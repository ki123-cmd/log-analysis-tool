const { createClient, getCallOptionsForMode, paginateAll, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();
async function main() {
  const app_token = process.env.APP_TOKEN;
  if (!app_token) { console.error('ERROR: APP_TOKEN required'); process.exit(1); }
  const items = await paginateAll(
    (params) => client.bitable.v1.appDashboard.list({ path: { app_token }, params }, userOpt),
    'items'
  );
  writeOutput(items);
}
main().catch(writeError);
