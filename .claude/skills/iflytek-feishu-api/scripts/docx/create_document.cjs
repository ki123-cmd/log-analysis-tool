/**
 * create_document.cjs — 创建文档
 * ENV: DOC_TITLE (必需), FOLDER_TOKEN (可选), IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * 创建后自动执行（基于 config.json 配置）：
 *   - defaultLinkShare: 设置链接分享权限（如 tenant_readable）
 *   - defaultOwner: 转移文档所有者（如 mplei@iflytek.com）
 */
const {
  createClient,
  getCallOptionsForMode,
  loadConfig,
  resolveFolderToken,
  shouldSkipDefaultOwnerTransfer,
  sleep,
  writeError,
  writeOutput,
} = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();
const config = loadConfig();

async function main() {
  const title = process.env.DOC_TITLE;
  if (!title) { console.error('ERROR: DOC_TITLE required'); process.exit(1); }
  const data = { title };
  const folderToken = resolveFolderToken(process.env.FOLDER_TOKEN);
  if (folderToken) data.folder_token = folderToken;

  // 1. 创建文档
  const res = await client.docx.document.create({ data }, userOpt);
  const doc = res?.data?.document;
  if (!doc?.document_id) { console.error('Failed:', JSON.stringify(res, null, 2)); process.exit(1); }
  const docId = doc.document_id;

  const result = {
    document_id: docId,
    revision_id: doc.revision_id,
    title: doc.title,
    url: `https://yf2ljykclb.xfchat.iflytek.com/docx/${docId}`,
  };

  // 2. 设置链接分享权限
  const linkShare = process.env.LINK_SHARE || config.defaultLinkShare;
  if (linkShare) {
    await sleep(200);
    try {
      await client.drive.v1.permissionPublic.patch({
        path: { token: docId },
        params: { type: 'docx' },
        data: { link_share_entity: linkShare },
      }, userOpt);
      result.link_share = linkShare;
    } catch (e) {
      result.link_share_error = e?.response?.data?.msg || e.message;
    }
  }

  // 3. 转移所有者
  const newOwner = process.env.NEW_OWNER || config.defaultOwner;
  const ownerType = process.env.OWNER_TYPE || config.defaultOwnerType || 'email';
  if (newOwner) {
    if (shouldSkipDefaultOwnerTransfer({ requestOptions: userOpt })) {
      result.owner_skipped_reason = '当前以用户身份创建，默认保持当前登录用户为所有者，不自动转移';
    } else {
      await sleep(200);
      try {
        await client.drive.v1.permissionMember.transferOwner({
          path: { token: docId },
          params: { type: 'docx' },
          data: {
            member_type: ownerType,
            member_id: newOwner,
          },
        }, userOpt);
        result.owner = newOwner;
      } catch (e) {
        result.owner_error = e?.response?.data?.msg || e.message;
      }
    }
  }

  // hints: 让 AI 拿到输出后直接执行下一步，无需再读 SKILL.md
  result.hints = {
    write_content: `DOC_ID='${docId}' node scripts/docx/write_document.cjs <<'EOF'\n{ "blocks": [{"type":"heading2","text":"标题"}, {"type":"text","text":"正文"}] }\nEOF`,
    append_table_row: `DOC_ID='${docId}' node scripts/docx/append_table_rows.cjs <<'EOF'\n{ "rows": [["列1值","列2值"]] }\nEOF  单元格值可为字符串/数组(有序列表)/对象数组(任意块)`,
    block_types: 'heading1~9, text, bullet, ordered, code, quote, divider, callout, table, image, file',
    table: '{"type":"table","data":[["列1","列2"],["值1","值2"]],"header_row":true}',
    table_rich_cell: '单元格支持三种格式: "字符串"→纯文本, ["a","b"]→有序列表, [{"type":"bullet","text":"x"},{"type":"ordered","text":"y"}]→任意块组合(text/bullet/ordered/code/quote)',
    callout: '{"type":"callout","text":"内容","emoji":"star","bg":2,"border":2}',
    image: '{"type":"image","path":"/absolute/path/to/photo.png"}',
    file: '{"type":"file","path":"/absolute/path/to/document.pdf"}',
    insert_image: `DOC_ID='${docId}' FILE_PATH='photo.png' node scripts/docx/insert_image.cjs`,
    insert_grid: `DOC_ID='${docId}' COLUMN_COUNT=2 node scripts/docx/insert_grid.cjs`,
    mention: '文本中 {{mention:ou_xxx}} 可 @人',
  };

  writeOutput(result);
}
main().catch(writeError);
