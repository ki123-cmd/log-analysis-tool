/**
 * transfer_owner.cjs — 转移文档所有者
 * ENV: DOC_TOKEN (必需), DOC_TYPE (可选, 默认 docx)
 *      NEW_OWNER (必需, 新所有者 ID)
 *      OWNER_TYPE (可选, 默认 email, 可选: email/userid/openid)
 *      REMOVE_OLD (可选, 默认 false, 是否移除旧所有者权限)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const token = process.env.DOC_TOKEN;
  const newOwner = process.env.NEW_OWNER;
  if (!token || !newOwner) { console.error('ERROR: DOC_TOKEN and NEW_OWNER required'); process.exit(1); }

  const res = await client.drive.v1.permissionMember.transferOwner({
    path: { token },
    params: { type: process.env.DOC_TYPE || 'docx' },
    data: {
      member_type: process.env.OWNER_TYPE || 'email',
      member_id: newOwner,
      remove_old_owner: process.env.REMOVE_OLD === 'true',
    },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
