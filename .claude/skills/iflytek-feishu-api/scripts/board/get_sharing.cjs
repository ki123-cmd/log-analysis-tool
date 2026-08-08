/**
 * get_sharing.cjs — 获取白板分享设置
 * ENV: WHITEBOARD_ID (必需)
 *
 * WARNING: client.board.v1.whiteboardSharing has NO methods in the current SDK.
 * This script will fail at runtime.
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const whiteboard_id = process.env.WHITEBOARD_ID;
  if (!whiteboard_id) { console.error('ERROR: WHITEBOARD_ID required'); process.exit(1); }
  console.error(JSON.stringify({ error: 'whiteboardSharing has no methods in this SDK version. The namespace exists but exposes no callable methods.' }));
  process.exit(1);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
