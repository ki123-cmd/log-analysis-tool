/**
 * update_space_setting.cjs — 更新知识空间设置
 * ENV: SPACE_ID (必需), INPUT_JSON (必需, JSON文件: 设置字段)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.wiki.v2.spaceSetting.update
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spaceId = process.env.SPACE_ID;
  if (!spaceId) { console.error('ERROR: SPACE_ID required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.wiki.v2.spaceSetting.update({
    path: { space_id: spaceId },
    data: input,
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
