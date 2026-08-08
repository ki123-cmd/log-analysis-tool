/**
 * get_space.cjs — 获取知识空间详情
 * ENV: SPACE_ID (必需)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.wiki.v2.space.get
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spaceId = process.env.SPACE_ID;
  if (!spaceId) { console.error('ERROR: SPACE_ID required'); process.exit(1); }
  const res = await client.wiki.v2.space.get({
    path: { space_id: spaceId },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
