const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();
async function main() {
  const app_token = process.env.APP_TOKEN;
  if (!app_token) { console.error('ERROR: APP_TOKEN required'); process.exit(1); }
  const input = readJsonInput();
  if (!input) { console.error('ERROR: INPUT_JSON required'); process.exit(1); }
  const res = await client.bitable.v1.appTable.batchDelete({ path: { app_token }, data: input }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
