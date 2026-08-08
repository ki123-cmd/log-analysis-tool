/**
 * create_app.cjs — 创建多维表格
 * ENV: APP_NAME (必需), FOLDER_TOKEN (可选), IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 *
 * 创建后自动执行（基于 config.json 配置）：
 *   - defaultLinkShare: 设置链接分享权限（如 tenant_readable）
 *   - defaultOwner: 转移所有者（如 mplei@iflytek.com）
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
  const name = process.env.APP_NAME;
  if (!name) { console.error('ERROR: APP_NAME required'); process.exit(1); }
  const data = { name };
  const folderToken = resolveFolderToken(process.env.FOLDER_TOKEN);
  if (folderToken) data.folder_token = folderToken;

  // 1. 创建多维表格
  const res = await client.bitable.v1.app.create({ data }, userOpt);
  const app = res?.data?.app;
  if (!app?.app_token) { console.error('Failed:', JSON.stringify(res, null, 2)); process.exit(1); }
  const appToken = app.app_token;

  const result = {
    app_token: appToken,
    default_table_id: app.default_table_id,
    folder_token: app.folder_token || '',
    name: app.name,
    url: `https://yf2ljykclb.xfchat.iflytek.com/base/${appToken}`,
  };

  // 2. 查询默认表的字段列表（避免调用方猜字段名）
  if (app.default_table_id) {
    await sleep(200);
    try {
      const fieldsRes = await client.bitable.v1.appTableField.list({
        path: { app_token: appToken, table_id: app.default_table_id },
      }, userOpt);
      result.default_fields = (fieldsRes?.data?.items || []).map(f => ({
        field_id: f.field_id,
        field_name: f.field_name,
        type: f.type,
        is_primary: f.is_primary || false,
      }));
    } catch (e) {
      result.default_fields_error = e?.response?.data?.msg || e.message;
    }
  }

  // 3. 清理默认空记录（API 创建表格时自带约 10 条空行）
  if (app.default_table_id) {
    await sleep(200);
    try {
      const recRes = await client.bitable.v1.appTableRecord.search({
        path: { app_token: appToken, table_id: app.default_table_id },
        data: { page_size: 100 },
      }, userOpt);
      const emptyIds = (recRes?.data?.items || [])
        .filter(r => !r.fields || Object.keys(r.fields).length === 0)
        .map(r => r.record_id);
      if (emptyIds.length > 0) {
        await sleep(200);
        await client.bitable.v1.appTableRecord.batchDelete({
          path: { app_token: appToken, table_id: app.default_table_id },
          data: { records: emptyIds },
        }, userOpt);
        result.cleaned_empty_records = emptyIds.length;
      }
    } catch (e) {
      result.clean_empty_records_error = e?.response?.data?.msg || e.message;
    }
  }

  // 4. 设置链接分享权限
  const linkShare = process.env.LINK_SHARE || config.defaultLinkShare;
  if (linkShare) {
    await sleep(200);
    try {
      await client.drive.v1.permissionPublic.patch({
        path: { token: appToken },
        params: { type: 'bitable' },
        data: { link_share_entity: linkShare },
      }, userOpt);
      result.link_share = linkShare;
    } catch (e) {
      result.link_share_error = e?.response?.data?.msg || e.message;
    }
  }

  // 5. 转移所有者
  const newOwner = process.env.NEW_OWNER || config.defaultOwner;
  const ownerType = process.env.OWNER_TYPE || config.defaultOwnerType || 'email';
  if (newOwner) {
    if (shouldSkipDefaultOwnerTransfer({ requestOptions: userOpt })) {
      result.owner_skipped_reason = '当前以用户身份创建，默认保持当前登录用户为所有者，不自动转移';
    } else {
      await sleep(200);
      try {
        await client.drive.v1.permissionMember.transferOwner({
          path: { token: appToken },
          params: { type: 'bitable' },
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
  const primaryField = (result.default_fields?.find(f => f.is_primary) || {}).field_name || '文本';
  result.hints = {
    add_field: `APP_TOKEN='${appToken}' TABLE_ID='${app.default_table_id}' node scripts/bitable/create_field.cjs <<'EOF'\n{ "field_name": "字段名", "type": 3, "property": { "options": [{"name":"选项1"},{"name":"选项2"}] } }\nEOF`,
    add_records: `APP_TOKEN='${appToken}' TABLE_ID='${app.default_table_id}' node scripts/bitable/batch_create_records.cjs <<'EOF'\n{ "records": [{"fields": {"${primaryField}": "值"}}] }\nEOF`,
    field_types: 'type: 1=文本 2=数字 3=单选 4=多选 5=日期 7=复选框 11=人员 15=超链接 17=附件',
    note: `字段名必须与 default_fields 完全一致（主字段叫"${primaryField}"，不是"多行文本"）`,
  };

  writeOutput(result);
}
main().catch(writeError);
