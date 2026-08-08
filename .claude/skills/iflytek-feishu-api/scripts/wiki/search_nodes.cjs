/**
 * search_nodes.cjs — 搜索知识空间节点
 * ENV: INPUT_JSON (必需, JSON文件: {query, ...其他搜索参数})
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.wiki.v1.node.search (注意: v1!)
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const input = readJsonInput();
  if (!input.query) { console.error('ERROR: query required in JSON'); process.exit(1); }
  const res = await client.wiki.v1.node.search({
    data: input,
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
