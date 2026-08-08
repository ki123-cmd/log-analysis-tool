/**
 * create_node.cjs — 创建白板节点（批量）
 * ENV: WHITEBOARD_ID (必需), IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 * STDIN JSON: { "nodes": [{ type, x, y, width, height, text, style, ... }, ...] }
 *   或 单节点写法: { "type": "text_shape", ... } (自动包装为 nodes[0])
 * 返回: { ids: [...], client_token? }
 * SDK: client.board.v1.whiteboardNode.create
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const whiteboard_id = process.env.WHITEBOARD_ID;
  if (!whiteboard_id) { console.error('ERROR: WHITEBOARD_ID required'); process.exit(1); }
  const input = readJsonInput();
  const nodes = input.nodes || (input.type ? [input] : null);
  if (!nodes) { console.error('ERROR: INPUT_JSON must contain "nodes" array or a single node object with "type"'); process.exit(1); }
  const res = await client.board.v1.whiteboardNode.create({
    path: { whiteboard_id },
    data: { nodes },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
