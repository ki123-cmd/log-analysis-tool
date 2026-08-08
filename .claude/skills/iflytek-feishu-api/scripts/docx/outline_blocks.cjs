/**
 * outline_blocks.cjs — 获取文档结构大纲（精简字段，便于扫描定位）
 *
 * ENV: DOC_ID (必需), IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * 与 list_blocks 区别：
 *   list_blocks 返回每块完整字段（每块几十个字段，含样式/属性/嵌套），整篇几十 KB
 *   outline_blocks 仅返回 [{block_id, type, parent_id, index, text}]，便于一眼看清结构
 *
 * 用途：
 *   - 修改文档前先 outline 拿到现状，确定要改哪块（block_id）
 *   - 后续用 update_block / delete_block_by_id / create_block(index=N) 原子操作
 *   - 避免 "delete_blocks 全清 + write_document 重建" 的暴力流
 *
 * 输出每块字段：
 *   block_id   — 块 ID
 *   type       — 人类可读类型名（heading2/text/bullet/table 等）
 *   type_code  — 原始数字 type
 *   parent_id  — 父块 ID（文档根的 parent_id 为空）
 *   index      — 在父块 children 中的位置（用于 delete/insert at index）
 *   text       — 文本预览（前 80 字符，无文本块为 ""）
 */
const { createClient, getCallOptionsForMode, paginateAll, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

// i讯飞实例实测类型映射（与公开 Lark 文档差异处见 references/docx-block-types.md）：
//   17 = 已废弃（创建一律 1770001）
//   18 = bitable（不是 callout 旧版）
//   19 = callout
//   30 = sheet（嵌入电子表格引用，token 形如 {spreadsheet_token}_{sheet_id}）
const TYPE_NAMES = {
  1: 'page', 2: 'text',
  3: 'heading1', 4: 'heading2', 5: 'heading3', 6: 'heading4', 7: 'heading5',
  8: 'heading6', 9: 'heading7', 10: 'heading8', 11: 'heading9',
  12: 'bullet', 13: 'ordered', 14: 'code', 15: 'quote', 16: 'todo',
  17: 'unknown_17', 18: 'bitable', 19: 'callout', 20: 'chat_card', 21: 'diagram',
  22: 'divider', 23: 'file', 24: 'grid', 25: 'grid_column', 26: 'iframe',
  27: 'image', 28: 'widget', 29: 'mindnote', 30: 'sheet', 31: 'table',
  32: 'table_cell', 33: 'view', 34: 'undefined', 35: 'quote_container',
  37: 'task', 38: 'okr', 43: 'board', 999: 'add_ons',
};

const TEXT_PREVIEW_MAX = 80;

// 拆解 sheet/bitable 嵌入块的复合 token；返回 null 表示拆解失败
// 实测格式：sheet.token = `{spreadsheet_token}_{sheet_id}`；bitable.token = `{app_token}_{table_id}`
function splitEmbeddedToken(rawToken) {
  if (typeof rawToken !== 'string' || !rawToken.includes('_')) return null;
  const idx = rawToken.lastIndexOf('_');
  const head = rawToken.slice(0, idx);
  const tail = rawToken.slice(idx + 1);
  if (!head || !tail) return null;
  return { container: head, inner: tail };
}

function extractText(block) {
  // 嵌入引用块（sheet=30 / bitable=18）的 token 在常规字段里无 elements，
  // 给出拆解后的预览便于 Agent 直接看到容器 token 和内部 id
  if (block.block_type === 30 && block.sheet?.token) {
    const parts = splitEmbeddedToken(block.sheet.token);
    return parts
      ? `spreadsheet=${parts.container} sheet_id=${parts.inner}`
      : `sheet.token=${block.sheet.token}`;
  }
  if (block.block_type === 18 && block.bitable?.token) {
    const parts = splitEmbeddedToken(block.bitable.token);
    return parts
      ? `app=${parts.container} table_id=${parts.inner}`
      : `bitable.token=${block.bitable.token}`;
  }
  const typeName = TYPE_NAMES[block.block_type];
  if (!typeName) return '';
  const content = block[typeName];
  if (!content?.elements) return '';
  const text = content.elements.map(el => {
    if (el.text_run?.content) return el.text_run.content;
    if (el.mention_user?.user_id) return `@${el.mention_user.user_id}`;
    if (el.equation?.content) return `[eq:${el.equation.content}]`;
    return '';
  }).join('');
  if (text.length <= TEXT_PREVIEW_MAX) return text;
  return text.slice(0, TEXT_PREVIEW_MAX) + '…';
}

async function main() {
  const docId = process.env.DOC_ID;
  if (!docId) { console.error('ERROR: DOC_ID required'); process.exit(1); }

  const blocks = await paginateAll((pageToken, pageSize) =>
    client.docx.documentBlock.list({
      path: { document_id: docId },
      params: { page_size: pageSize, page_token: pageToken },
    }, userOpt)
  );

  // 按 parent_id 分组累计 index（list 顺序即文档顺序，同父下兄弟相对顺序保持）
  const indexCounter = new Map();
  const outline = blocks.map(b => {
    const parentId = b.parent_id || '';
    const idx = indexCounter.get(parentId) || 0;
    indexCounter.set(parentId, idx + 1);
    return {
      block_id: b.block_id,
      type: TYPE_NAMES[b.block_type] || `unknown_${b.block_type}`,
      type_code: b.block_type,
      parent_id: parentId,
      index: idx,
      text: extractText(b),
    };
  });

  writeOutput({ total: outline.length, blocks: outline });
}
main().catch(writeError);
