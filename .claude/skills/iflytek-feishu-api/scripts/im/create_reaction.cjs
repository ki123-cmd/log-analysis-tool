/**
 * create_reaction.cjs — 添加消息表情回复
 * ENV: MESSAGE_ID (必需), EMOJI_TYPE (必需, 如 SMILE/THUMBSUP)
 *
 * SDK: client.im.v1.messageReaction.create
 */
const { createClient, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const messageId = process.env.MESSAGE_ID;
  const emojiType = process.env.EMOJI_TYPE;
  if (!messageId) { console.error('ERROR: MESSAGE_ID required'); process.exit(1); }
  if (!emojiType) { console.error('ERROR: EMOJI_TYPE required'); process.exit(1); }
  const res = await client.im.v1.messageReaction.create({
    path: { message_id: messageId },
    data: { reaction_type: { emoji_type: emojiType } },
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
