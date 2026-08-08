/**
 * delete_reaction.cjs — 删除消息表情回复
 * ENV: MESSAGE_ID (必需), REACTION_ID (必需)
 *
 * SDK: client.im.v1.messageReaction.delete
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const messageId = process.env.MESSAGE_ID;
  const reactionId = process.env.REACTION_ID;
  if (!messageId) { console.error('ERROR: MESSAGE_ID required'); process.exit(1); }
  if (!reactionId) { console.error('ERROR: REACTION_ID required'); process.exit(1); }
  const res = await client.im.v1.messageReaction.delete({
    path: { message_id: messageId, reaction_id: reactionId },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
