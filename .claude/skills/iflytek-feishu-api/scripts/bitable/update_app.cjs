const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();
async function main() {
  const app_token = process.env.APP_TOKEN;
  if (!app_token) { console.error('ERROR: APP_TOKEN required'); process.exit(1); }
  const data = {};
  if (process.env.APP_NAME) data.name = process.env.APP_NAME;
  if (process.env.IS_ADVANCED) data.is_advanced = process.env.IS_ADVANCED === 'true';
  const res = await client.bitable.v1.app.update({ path: { app_token }, data }, userOpt);
  writeOutput(res?.data?.app);
}
main().catch(writeError);
