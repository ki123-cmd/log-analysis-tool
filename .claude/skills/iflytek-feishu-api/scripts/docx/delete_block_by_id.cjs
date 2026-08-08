/**
 * delete_block_by_id.cjs — 按 block_id 删除块（自动解析父块和 index）
 *
 * ENV:
 *   DOC_ID    (必需)
 *   BLOCK_ID  (单个删除) 或 BLOCK_IDS (多个，逗号分隔)
 *   IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * 与 delete_blocks.cjs 区别：
 *   delete_blocks 要求传 (BLOCK_ID=父块ID, START_INDEX, END_INDEX)，
 *     但 Agent 通常只有目标块的 block_id，要先 list_blocks 反查 index。
 *   本脚本接受目标块的 block_id 直接删除，内部自动 list + 计算 (parent_id, index)。
 *
 * 多块删除策略：
 *   1. 同父块下按 index 降序删除（避免 index 偏移）
 *   2. 不同父块独立处理
 *   3. 每次操作前重新获取 revision_id（删除后 revision 会增加）
 *
 * 拒绝场景：
 *   - 文档根块（page，parent_id 为空）不可删
 *   - block_id 不存在：报错并列出找到的全部 block_id 数
 */
const { createClient, getCallOptionsForMode, getRevision, paginateAll, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const docId = process.env.DOC_ID;
  if (!docId) { console.error('ERROR: DOC_ID required'); process.exit(1); }

  const idsRaw = process.env.BLOCK_IDS || process.env.BLOCK_ID;
  if (!idsRaw) { console.error('ERROR: BLOCK_ID or BLOCK_IDS required'); process.exit(1); }
  const targetIds = idsRaw.split(',').map(s => s.trim()).filter(Boolean);
  if (targetIds.length === 0) { console.error('ERROR: BLOCK_IDS parsed to empty list'); process.exit(1); }

  const allBlocks = await paginateAll((pageToken, pageSize) =>
    client.docx.documentBlock.list({
      path: { document_id: docId },
      params: { page_size: pageSize, page_token: pageToken },
    }, userOpt)
  );

  const childIndexMap = new Map();
  const indexCounter = new Map();
  for (const b of allBlocks) {
    const parentId = b.parent_id || '';
    const idx = indexCounter.get(parentId) || 0;
    indexCounter.set(parentId, idx + 1);
    childIndexMap.set(b.block_id, { parent_id: parentId, index: idx });
  }

  const items = [];
  const notFound = [];
  for (const bid of targetIds) {
    const info = childIndexMap.get(bid);
    if (!info) { notFound.push(bid); continue; }
    if (!info.parent_id) {
      console.error(`ERROR: block ${bid} 是文档根块（page），不可删除`); process.exit(1);
    }
    items.push({ block_id: bid, parent_id: info.parent_id, index: info.index });
  }
  if (notFound.length > 0) {
    console.error(`ERROR: 以下 block_id 在文档 ${docId} 中未找到: ${notFound.join(', ')}（文档共 ${allBlocks.length} 块）`);
    process.exit(1);
  }

  const byParent = new Map();
  for (const it of items) {
    const arr = byParent.get(it.parent_id) || [];
    arr.push(it);
    byParent.set(it.parent_id, arr);
  }

  const deleted = [];
  for (const [pid, group] of byParent) {
    group.sort((a, b) => b.index - a.index);
    for (const it of group) {
      const rev = await getRevision(client, docId, userOpt);
      await client.docx.documentBlockChildren.batchDelete({
        path: { document_id: docId, block_id: pid },
        params: { document_revision_id: rev },
        data: { start_index: it.index, end_index: it.index + 1 },
      }, userOpt);
      deleted.push({ block_id: it.block_id, parent_id: pid, deleted_at_index: it.index });
    }
  }

  writeOutput({
    requested: targetIds.length,
    deleted: deleted.length,
    items: deleted,
  });
}
main().catch(writeError);
