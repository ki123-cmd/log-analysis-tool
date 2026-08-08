/**
 * get_node.cjs — 获取知识空间节点详情
 * ENV: TOKEN (必需, 节点token)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.wiki.v2.space.getNode
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const token = process.env.TOKEN;
  if (!token) { console.error('ERROR: TOKEN required'); process.exit(1); }
  const res = await client.wiki.v2.space.getNode({
    params: { token },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
