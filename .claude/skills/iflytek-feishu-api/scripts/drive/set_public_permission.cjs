/**
 * set_public_permission.cjs — 设置文档公开权限（链接分享）
 * ENV: DOC_TOKEN (必需), DOC_TYPE (可选, 默认 docx), LINK_SHARE (可选, 默认 tenant_editable)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * LINK_SHARE 可选值:
 *   tenant_editable  — 组织内可编辑
 *   tenant_readable  — 组织内可阅读
 *   anyone_editable  — 任何人可编辑（⚠️ 私有实例可能返回500）
 *   anyone_readable   — 任何人可阅读
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const token = process.env.DOC_TOKEN;
  if (!token) { console.error('ERROR: DOC_TOKEN required'); process.exit(1); }
  const type = process.env.DOC_TYPE || 'docx';
  const linkShareEntity = process.env.LINK_SHARE || 'tenant_editable';

  const res = await client.drive.v1.permissionPublic.patch({
    path: { token },
    params: { type },
    data: { link_share_entity: linkShareEntity },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
