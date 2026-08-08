/**
 * get_whiteboard.cjs — 获取白板信息
 * ENV: WHITEBOARD_ID (必需)
 *
 * WARNING: client.board.v1.whiteboard.get does NOT exist in the current SDK.
 * Available whiteboard methods: downloadAsImage, theme, updateTheme.
 * There is no "get metadata" method. This script will fail at runtime.
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const whiteboard_id = process.env.WHITEBOARD_ID;
  if (!whiteboard_id) { console.error('ERROR: WHITEBOARD_ID required'); process.exit(1); }
  console.error(JSON.stringify({ error: 'whiteboard.get is not available in this SDK version. Available methods: downloadAsImage, theme, updateTheme.' }));
  process.exit(1);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
