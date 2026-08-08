/**
 * move_node.cjs — 移动知识空间节点
 * ENV: SPACE_ID (必需), NODE_TOKEN (必需), INPUT_JSON (必需, JSON文件: {target_parent_token, target_space_id})
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.wiki.v2.spaceNode.move
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spaceId = process.env.SPACE_ID;
  const nodeToken = process.env.NODE_TOKEN;
  if (!spaceId) { console.error('ERROR: SPACE_ID required'); process.exit(1); }
  if (!nodeToken) { console.error('ERROR: NODE_TOKEN required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.wiki.v2.spaceNode.move({
    path: { space_id: spaceId, node_token: nodeToken },
    data: input,
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
