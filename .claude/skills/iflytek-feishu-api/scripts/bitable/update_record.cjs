const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();
async function main() {
  const app_token = process.env.APP_TOKEN;
  const table_id = process.env.TABLE_ID;
  const record_id = process.env.RECORD_ID;
  if (!app_token) { console.error('ERROR: APP_TOKEN required'); process.exit(1); }
  if (!table_id) { console.error('ERROR: TABLE_ID required'); process.exit(1); }
  if (!record_id) { console.error('ERROR: RECORD_ID required'); process.exit(1); }
  const input = readJsonInput();
  if (!input) { console.error('ERROR: INPUT_JSON required'); process.exit(1); }
  const res = await client.bitable.v1.appTableRecord.update({ path: { app_token, table_id, record_id }, data: input }, userOpt);
  writeOutput(res?.data?.record);
}
main().catch(writeError);
