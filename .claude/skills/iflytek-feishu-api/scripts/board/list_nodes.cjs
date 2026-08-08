/**
 * list_nodes.cjs — 列出白板所有节点（一次性拉取，无分页）
 * ENV: WHITEBOARD_ID (必需), IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 * SDK: client.board.v1.whiteboardNode.list → { nodes: [...] }
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const whiteboard_id = process.env.WHITEBOARD_ID;
  if (!whiteboard_id) { console.error('ERROR: WHITEBOARD_ID required'); process.exit(1); }
  const res = await client.board.v1.whiteboardNode.list({
    path: { whiteboard_id },
  }, userOpt);
  writeOutput({ nodes: res?.data?.nodes || [] });
}
main().catch(writeError);
