/**
 * search_departments.cjs — 搜索部门
 * ENV: QUERY (必需)
 */
const { createClient, paginateAll, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const query = process.env.QUERY;
  if (!query) { console.error('ERROR: QUERY required'); process.exit(1); }
  const items = await paginateAll((pageToken, pageSize) =>
    client.contact.v3.department.search({
      data: { query },
      params: {
        page_size: pageSize,
        ...(pageToken ? { page_token: pageToken } : {}),
      },
    })
  );
  writeOutput(items);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
