/**
 * update_member.cjs — 更新协作者权限
 * ENV: DOC_TOKEN (必需), MEMBER_ID (必需), DOC_TYPE (可选, 默认 doc), INPUT_JSON (必需, JSON文件: {member_type, perm})
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.drive.v1.permissionMember.update
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const docToken = process.env.DOC_TOKEN;
  const memberId = process.env.MEMBER_ID;
  if (!docToken) { console.error('ERROR: DOC_TOKEN required'); process.exit(1); }
  if (!memberId) { console.error('ERROR: MEMBER_ID required'); process.exit(1); }
  const docType = process.env.DOC_TYPE || 'doc';
  const input = readJsonInput();
  const res = await client.drive.v1.permissionMember.update({
    path: { token: docToken, member_id: memberId },
    params: { type: docType },
    data: input,
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
