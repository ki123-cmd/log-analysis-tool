/**
 * insert_mermaid_widget.cjs — 在文档中插入「公式绘图小组件」(add_ons block, 渲染 Mermaid)
 *
 * i讯飞 / 飞书原生小组件，支持 Mermaid 全部图形：
 *   sequenceDiagram / flowchart / graph / classDiagram / stateDiagram /
 *   erDiagram / journey / gantt / pie / mindmap / timeline / gitGraph 等
 *
 * 与画板 (board) 的取舍：
 *   - 单张 Mermaid 图：优先用本脚本（轻量、无独立 token、随文档存储）
 *   - 复杂可视化 / 多人协作 / 自由节点：用 lark-whiteboard 画板
 *
 * ENV:
 *   DOC_ID            必需
 *   BLOCK_ID          可选 父块 ID，默认 DOC_ID（插入到文档根）
 *   INDEX             可选 在父块 children 中的位置，默认 -1（追加到末尾）
 *   AFTER_BLOCK_ID    可选 高阶：插入到指定块之后（自动算 parent_id 和 index+1，覆盖 BLOCK_ID/INDEX）
 *   IFLYTEK_AUTH_MODE 可选 tenant 默认 / user / auto
 *
 * STDIN / INPUT_JSON:
 *   { "data": "<Mermaid 源码>", "theme": "default", "view": "chart" }
 *   - data  必填 Mermaid 源码（多行字符串，含 \n）
 *   - theme 可选 默认 "default"
 *   - view  可选 默认 "chart"
 *
 * 修改已有公式绘图块：
 *   服务端 update_add_ons 的字段 schema 未公开（实测 7 种 payload 全 invalid param），
 *   修改请走「删旧建新」：delete_block_by_id.cjs + 本脚本重新插入。
 *
 * 示例：
 *   DOC_ID='doxrzXXX' node scripts/docx/insert_mermaid_widget.cjs <<'EOF'
 *   { "data": "graph TD\nA[开始]-->B[结束]" }
 *   EOF
 */
const {
  createClient,
  getCallOptionsForMode,
  getRevision,
  readJsonInput,
  paginateAll,
  writeError,
  writeOutput,
} = require('../lib/client.cjs');

const COMPONENT_TYPE_ID = 'blk_631fefbbae02400430b8f9f4';

const client = createClient();
const userOpt = getCallOptionsForMode();

async function resolveAfterBlock(docId, afterBlockId) {
  const all = await paginateAll((pageToken, pageSize) =>
    client.docx.documentBlock.list({
      path: { document_id: docId },
      params: { page_size: pageSize, page_token: pageToken },
    }, userOpt)
  );
  const target = all.find((b) => b.block_id === afterBlockId);
  if (!target) throw new Error(`AFTER_BLOCK_ID ${afterBlockId} 未在文档中找到`);
  const parentId = target.parent_id;
  if (!parentId) throw new Error(`AFTER_BLOCK_ID ${afterBlockId} 无父块`);
  const parent = all.find((b) => b.block_id === parentId);
  const children = parent?.children || [];
  const idx = children.indexOf(afterBlockId);
  if (idx === -1) throw new Error(`AFTER_BLOCK_ID ${afterBlockId} 不在父块 ${parentId} 的 children 中`);
  return { parentId, index: idx + 1 };
}

async function main() {
  const docId = process.env.DOC_ID;
  if (!docId) { console.error('ERROR: DOC_ID required'); process.exit(1); }

  const input = readJsonInput();
  if (!input || typeof input.data !== 'string' || !input.data.trim()) {
    console.error('ERROR: stdin/INPUT_JSON must contain non-empty "data" (Mermaid source)');
    process.exit(1);
  }

  let parentBlockId = process.env.BLOCK_ID || docId;
  let insertIndex = process.env.INDEX != null && process.env.INDEX !== '' ? Number(process.env.INDEX) : -1;
  if (process.env.AFTER_BLOCK_ID) {
    const { parentId, index } = await resolveAfterBlock(docId, process.env.AFTER_BLOCK_ID);
    parentBlockId = parentId;
    insertIndex = index;
  }

  const record = JSON.stringify({
    data: input.data,
    theme: input.theme || 'default',
    view: input.view || 'chart',
  });

  const rev = await getRevision(client, docId, userOpt);
  const res = await client.docx.documentBlockChildren.create({
    path: { document_id: docId, block_id: parentBlockId },
    params: { document_revision_id: rev },
    data: {
      children: [{
        block_type: 40,
        add_ons: { component_id: '', component_type_id: COMPONENT_TYPE_ID, record },
      }],
      index: insertIndex,
    },
  }, userOpt);

  const created = res?.data?.children?.[0];
  writeOutput({
    block_id: created?.block_id,
    block_type: 40,
    document_id: docId,
    parent_id: parentBlockId,
    index_used: insertIndex,
    component_type_id: COMPONENT_TYPE_ID,
    record_data_head: input.data.slice(0, 80),
  }, '修改已有公式绘图块请走删旧建新：delete_block_by_id.cjs + 本脚本重新插入');
}

main().catch(writeError);
