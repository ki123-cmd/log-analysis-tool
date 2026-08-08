/**
 * check_member_auth.cjs — 判断当前用户对文档的权限
 * ENV: DOC_TOKEN (必需), DOC_TYPE (可选, 默认 doc), IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.drive.v1.permissionMember.auth
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const docToken = process.env.DOC_TOKEN;
  if (!docToken) { console.error('ERROR: DOC_TOKEN required'); process.exit(1); }
  const docType = process.env.DOC_TYPE || 'doc';
  const res = await client.drive.v1.permissionMember.auth({
    path: { token: docToken },
    params: { type: docType },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
