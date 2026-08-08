---
name: iflytek-feishu-api:comment
description: "Comment 文档评论原子 API：评论和回复的完整 CRUD。8 个脚本覆盖全部文档评论 API。"
---

# Comment 文档评论 API

> 覆盖文档评论全部 8 个 API，通过 Node SDK 直接调用。
> **注意**: FILE_TYPE 默认为 `docx`，支持 `docx`、`sheet`、`bitable` 等类型。

## 认证模式

- 所有脚本均支持 `IFLYTEK_AUTH_MODE=tenant|user|auto`。
- 评论通常跟具体文档/表格权限一致；如果资源是“只有当前用户能看到”，评论接口也应使用 `IFLYTEK_AUTH_MODE='user'`。
- 评论 `sheet` / `bitable` 时，除 `FILE_TYPE` 外，也要确保当前 OAuth scope 与资源权限已配置好。

示例：

```bash
IFLYTEK_AUTH_MODE='user' FILE_TYPE='sheet' FILE_TOKEN='shtcnXXX' node scripts/comment/list_comments.cjs
```

## 评论 (4 API)

### 创建评论
```bash
FILE_TOKEN='doxrzXXX' node scripts/comment/create_comment.cjs <<'EOF'
{
  "is_whole": false,
  "quote": "被评论的引用文本（必须能在文档正文中精确匹配）",
  "reply_list": {
    "replies": [{
      "content": {
        "elements": [{ "type": "text_run", "text_run": { "text": "评论正文" } }]
      }
    }]
  }
}
EOF
# 可选: FILE_TYPE='docx' (默认)
```

### ⚠️ 已知踩坑（违反任一条都会返回 1069302 param error / 9499 invalid params）

1. **入参 schema 必须用 `reply_list.replies[].content.elements[].text_run`，不是 `content:[{type,text}]`**（早期版本是后者，会被 API 拒绝 9499）。
2. **评论正文 text 中含 `>` / `<` 半角尖括号 → 1069302 param error**。写口径优先级时把 `永久>年>季>月>天` 改成 `永久、年、季、月、天`。
3. **quote 锚点不能指向以下内容**（会返回 1069302）：
   - heading 标题块（如 "比例分析模块"）
   - table 单元格内的文字（如表头 "ARPU"、占位符 "xxx"）
   - 过短文本（< 4 个字符）
   - 文档中不存在的子串（必须与 `get_raw_content` 输出严格一致）
   - 优先选择 text / bullet / ordered / quote / code 这类正文段落作为锚点
4. **同一段文本的 quote 在短时间内重复使用可能失败**：换一个相邻段落作为锚点。
5. **真正需要文档级评论时**，目前 `is_whole: true`（无 quote）也会被该 API 拒绝。如果某段必须评论但又找不到合法锚点，把位置信息写进评论正文（例如「位于 X模块→Y表→末行」），然后挂到一个**附近**的合法段落上。

### 获取评论
```bash
FILE_TOKEN='doxrzXXX' COMMENT_ID='7012345678' node scripts/comment/get_comment.cjs
# 可选: FILE_TYPE='docx'
```

### 获取评论列表
```bash
FILE_TOKEN='doxrzXXX' node scripts/comment/list_comments.cjs
# 可选: FILE_TYPE='docx'
# 可选: IS_WHOLE='true|false'  (默认 false — 见踩坑 #6)
# 可选: IS_SOLVED='true|false'
# 可选: PAGE_SIZE=20           (脚本默认 20；调大需自行验证不会触发 1069302，见踩坑 #6)
# 可选: USER_ID_TYPE='open_id' (默认 open_id)
# 自动处理分页
```

⚠️ **list_comments 在 i讯飞实例的两个默认值与开放平台文档不一致**：

6. **page_size 上限较低** — 开放平台默认/上限 100，i讯飞实例实测 ≥100 必报 `1069302 param error`（无论 tenant/user、无论 is_whole/is_solved 组合）。脚本默认 `PAGE_SIZE=20` 走分页，调大需自行验证；新写 list 类脚本时也别直接用 paginateAll 默认 500。
7. **默认 `is_whole=false`**（与开放平台文档默认相同，但与早期脚本默认 `true` 不同）。原因：i讯飞实例 `is_whole=true` 的文档级评论接口实际不可用（参见上文踩坑 #5），默认 true 会拿到空结果。需要文档级评论时，仍可显式 `IS_WHOLE='true'`。

### 解决/恢复评论
```bash
FILE_TOKEN='doxrzXXX' COMMENT_ID='7012345678' node scripts/comment/patch_comment.cjs <<'EOF'
{ "is_solved": true }
EOF
# 可选: FILE_TYPE='docx'
```

⚠️ **patch_comment 在 i讯飞实例上对非自己创建/或刚建的评论会返回 1069301 fail**，无法标记已解决，需要让用户在浏览器手动操作。

## 回复 (4 API)

### 添加回复
```bash
FILE_TOKEN='doxrzXXX' COMMENT_ID='7012345678' node scripts/comment/create_reply.cjs <<'EOF'
{ "content": [{ "type": "text", "text": "已修改" }] }
EOF
# 可选: FILE_TYPE='docx'
```

⚠️ **当前 SDK 版本 `fileCommentReply.create` 未暴露**（只有 list/update/delete）。需要"追加内容到已有评论"时只能新建一条独立评论代替。

### 获取回复列表
```bash
FILE_TOKEN='doxrzXXX' COMMENT_ID='7012345678' node scripts/comment/list_replies.cjs
# 可选: FILE_TYPE='docx'
# 自动处理分页
```

### 更新回复
```bash
FILE_TOKEN='doxrzXXX' COMMENT_ID='7012345678' REPLY_ID='7023456789' node scripts/comment/update_reply.cjs <<'EOF'
{ "content": [{ "type": "text", "text": "更新后的回复" }] }
EOF
# 可选: FILE_TYPE='docx'
```

### 删除回复
```bash
FILE_TOKEN='doxrzXXX' COMMENT_ID='7012345678' REPLY_ID='7023456789' node scripts/comment/delete_reply.cjs
# 可选: FILE_TYPE='docx'
```
