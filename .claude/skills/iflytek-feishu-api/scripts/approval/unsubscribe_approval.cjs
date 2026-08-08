/**
 * unsubscribe_approval.cjs — 取消订阅审批事件
 * ENV: APPROVAL_CODE (必需)
 *
 * SDK: client.approval.v4.approval.unsubscribe
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const approvalCode = process.env.APPROVAL_CODE;
  if (!approvalCode) { console.error('ERROR: APPROVAL_CODE required'); process.exit(1); }
  const res = await client.approval.v4.approval.unsubscribe({
    path: { approval_code: approvalCode },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
