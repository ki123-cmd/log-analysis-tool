/**
 * add_member_permission.cjs — 添加协作者权限
 * ENV: DOC_TOKEN (必需), DOC_TYPE (可选, 默认 docx)
 *      MEMBER_ID (必需, 邮箱/user_id/open_id/chat_id)
 *      MEMBER_TYPE (可选, 默认 email, 可选: email/userid/openid/openchat)
 *      PERM (可选, 默认 full_access, 可选: full_access/edit/view)
 *      NOTIFY (可选, 默认 true)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const token = process.env.DOC_TOKEN;
  const memberId = process.env.MEMBER_ID;
  if (!token || !memberId) { console.error('ERROR: DOC_TOKEN and MEMBER_ID required'); process.exit(1); }

  const res = await client.drive.v1.permissionMember.create({
    path: { token },
    params: { type: process.env.DOC_TYPE || 'docx', need_notification: process.env.NOTIFY !== 'false' },
    data: {
      member_type: process.env.MEMBER_TYPE || 'email',
      member_id: memberId,
      perm: process.env.PERM || 'full_access',
    },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
