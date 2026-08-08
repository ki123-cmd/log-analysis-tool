/**
 * list_nodes.cjs — 获取知识空间子节点列表
 * ENV: SPACE_ID (必需), PARENT_NODE_TOKEN (可选, 为空则列出顶层节点)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.wiki.v2.spaceNode.list with paginateAll
 */
const { createClient, getCallOptionsForMode, paginateAll, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spaceId = process.env.SPACE_ID;
  if (!spaceId) { console.error('ERROR: SPACE_ID required'); process.exit(1); }
  const parentNodeToken = process.env.PARENT_NODE_TOKEN || '';
  const items = await paginateAll((pageToken, pageSize) =>
    client.wiki.v2.spaceNode.list({
      path: { space_id: spaceId },
      params: { page_size: pageSize, page_token: pageToken, parent_node_token: parentNodeToken || undefined },
    }, userOpt)
  , 'items', 50);
  writeOutput({ total: items.length, nodes: items });
}
main().catch(writeError);
