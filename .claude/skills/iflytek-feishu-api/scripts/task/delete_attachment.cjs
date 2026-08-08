/**
 * delete_attachment.cjs — 删除任务附件
 * ENV: ATTACHMENT_GUID (必需)
 *
 * SDK: client.task.v2.attachment.delete
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const attachmentGuid = process.env.ATTACHMENT_GUID;
  if (!attachmentGuid) { console.error('ERROR: ATTACHMENT_GUID required'); process.exit(1); }
  const res = await client.task.v2.attachment.delete({
    path: { attachment_guid: attachmentGuid },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
