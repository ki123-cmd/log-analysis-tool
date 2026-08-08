/**
 * list_spaces.cjs — 获取知识空间列表
 * ENV: (无必需参数)
 *      IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * SDK: client.wiki.v2.space.list with paginateAll
 */
const { createClient, getCallOptionsForMode, paginateAll, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const items = await paginateAll((pageToken, pageSize) =>
    client.wiki.v2.space.list({
      params: { page_size: pageSize, page_token: pageToken },
    }, userOpt)
  , 'items', 50);
  writeOutput({ total: items.length, spaces: items });
}
main().catch(writeError);
