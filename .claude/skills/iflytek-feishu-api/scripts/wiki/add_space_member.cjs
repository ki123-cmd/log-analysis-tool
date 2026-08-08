/**
 * add_space_member.cjs — 添加知识空间成员
 * ENV: SPACE_ID (必需), INPUT_JSON (必需, JSON文件: {member_type, member_id, member_role})
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.wiki.v2.spaceMember.create
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spaceId = process.env.SPACE_ID;
  if (!spaceId) { console.error('ERROR: SPACE_ID required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.wiki.v2.spaceMember.create({
    path: { space_id: spaceId },
    data: input,
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
