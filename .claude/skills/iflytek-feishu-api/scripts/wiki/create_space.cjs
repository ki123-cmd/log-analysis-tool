/**
 * create_space.cjs — 创建知识空间
 * ENV: INPUT_JSON (必需, JSON文件: {name, description})
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.wiki.v2.space.create
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const input = readJsonInput();
  if (!input.name) { console.error('ERROR: name required in JSON'); process.exit(1); }
  const res = await client.wiki.v2.space.create({
    data: input,
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
