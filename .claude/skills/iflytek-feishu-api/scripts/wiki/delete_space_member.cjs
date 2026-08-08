/**
 * delete_space_member.cjs — 移除知识空间成员
 * ENV: SPACE_ID (必需), MEMBER_ID (必需), MEMBER_TYPE (可选, 默认 openid)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.wiki.v2.spaceMember.delete
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spaceId = process.env.SPACE_ID;
  const memberId = process.env.MEMBER_ID;
  if (!spaceId) { console.error('ERROR: SPACE_ID required'); process.exit(1); }
  if (!memberId) { console.error('ERROR: MEMBER_ID required'); process.exit(1); }
  const memberType = process.env.MEMBER_TYPE || 'openid';
  const res = await client.wiki.v2.spaceMember.delete({
    path: { space_id: spaceId, member_id: memberId },
    data: { member_type: memberType },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
