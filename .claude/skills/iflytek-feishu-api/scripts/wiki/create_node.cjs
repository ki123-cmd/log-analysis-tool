/**
 * create_node.cjs — 创建知识空间节点 (文档/文件夹)
 * ENV: SPACE_ID (必需), INPUT_JSON (必需, JSON: {obj_type, node_type, parent_node_token?, title?})
 *      node_type: "origin"(实体节点) 或 "shortcut"（快捷方式），必填
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.wiki.v2.spaceNode.create
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const spaceId = process.env.SPACE_ID;
  if (!spaceId) { console.error('ERROR: SPACE_ID required'); process.exit(1); }
  const input = readJsonInput();
  const res = await client.wiki.v2.spaceNode.create({
    path: { space_id: spaceId },
    data: input,
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
