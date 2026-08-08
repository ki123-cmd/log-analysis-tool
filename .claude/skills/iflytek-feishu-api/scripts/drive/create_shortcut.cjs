/**
 * create_shortcut.cjs — 创建快捷方式
 * ENV: PARENT_TOKEN (必需), TARGET_TOKEN (必需), TARGET_TYPE (必需, e.g. docx/sheet/bitable/folder)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.drive.v1.file.createShortcut
 */
const { createClient, getCallOptionsForMode, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const parentToken = process.env.PARENT_TOKEN;
  const targetToken = process.env.TARGET_TOKEN;
  const targetType = process.env.TARGET_TYPE;
  if (!parentToken) { console.error('ERROR: PARENT_TOKEN required'); process.exit(1); }
  if (!targetToken) { console.error('ERROR: TARGET_TOKEN required'); process.exit(1); }
  if (!targetType) { console.error('ERROR: TARGET_TYPE required'); process.exit(1); }
  const res = await client.drive.v1.file.createShortcut({
    data: {
      parent_token: parentToken,
      refer_entity: { refer_token: targetToken, refer_type: targetType },
    },
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
