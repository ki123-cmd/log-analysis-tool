---
name: iflytek-feishu-api:im
description: "消息与群组管理：发送/回复/编辑/撤回消息、表情回复、Pin、图片文件上传下载、群 CRUD、群成员、群公告。31 个脚本。"
---

# IM 消息与群组

## 发送消息

```bash
# 发送文本消息到群
RECEIVE_ID='oc_xxx' RECEIVE_ID_TYPE='chat_id' MSG_TYPE='text' \
CONTENT='{"text":"Hello from API"}' node scripts/im/send_message.cjs

# 发送富文本
RECEIVE_ID='oc_xxx' RECEIVE_ID_TYPE='chat_id' MSG_TYPE='post' \
CONTENT='{"zh_cn":{"title":"标题","content":[[{"tag":"text","text":"内容"}]]}}' \
node scripts/im/send_message.cjs

# 发送到个人（邮箱）
RECEIVE_ID='user@iflytek.com' RECEIVE_ID_TYPE='email' MSG_TYPE='text' \
CONTENT='{"text":"Hi"}' node scripts/im/send_message.cjs

# 回复消息
MESSAGE_ID='om_xxx' MSG_TYPE='text' CONTENT='{"text":"收到"}' node scripts/im/reply_message.cjs

# 编辑消息
MESSAGE_ID='om_xxx' MSG_TYPE='text' CONTENT='{"text":"已修改"}' node scripts/im/update_message.cjs

# 撤回消息
MESSAGE_ID='om_xxx' node scripts/im/delete_message.cjs

# 转发消息
MESSAGE_ID='om_xxx' RECEIVE_ID='oc_yyy' RECEIVE_ID_TYPE='chat_id' node scripts/im/forward_message.cjs
```

## 消息查询

```bash
# 获取群消息列表
CONTAINER_ID='oc_xxx' CONTAINER_ID_TYPE='chat' node scripts/im/list_messages.cjs

# 获取消息内容
MESSAGE_ID='om_xxx' node scripts/im/get_message.cjs

# 获取消息已读信息
MESSAGE_ID='om_xxx' node scripts/im/get_read_users.cjs
```

## 表情回复与 Pin

```bash
# 添加表情
MESSAGE_ID='om_xxx' EMOJI_TYPE='THUMBSUP' node scripts/im/create_reaction.cjs

# 获取表情列表
MESSAGE_ID='om_xxx' node scripts/im/list_reactions.cjs

# Pin 消息
MESSAGE_ID='om_xxx' node scripts/im/create_pin.cjs

# 获取 Pin 列表
CHAT_ID='oc_xxx' node scripts/im/list_pins.cjs
```

## 图片与文件

```bash
# 上传图片
IMAGE_PATH='./logo.png' node scripts/im/upload_image.cjs
# 返回 image_key，用于发送图片消息

# 下载图片
IMAGE_KEY='img_xxx' OUTPUT_PATH='./download.png' node scripts/im/get_image.cjs

# 上传文件
FILE_PATH='./doc.pdf' FILE_TYPE='pdf' FILE_NAME='doc.pdf' node scripts/im/upload_file.cjs

# 下载文件
FILE_KEY='file_xxx' OUTPUT_PATH='./download.pdf' node scripts/im/get_file.cjs
```

## 群管理

```bash
# 创建群
node scripts/im/create_chat.cjs <<'EOF'
{ "name": "测试群", "chat_mode": "group" }
EOF

# 获取群信息
CHAT_ID='oc_xxx' node scripts/im/get_chat.cjs

# 更新群信息
CHAT_ID='oc_xxx' node scripts/im/update_chat.cjs <<'EOF'
{ ... }
EOF

# 获取群列表
node scripts/im/list_chats.cjs

# 搜索群
QUERY='项目' node scripts/im/search_chats.cjs

# 解散群
CHAT_ID='oc_xxx' node scripts/im/delete_chat.cjs
```

## 群成员

```bash
# 获取群成员
CHAT_ID='oc_xxx' node scripts/im/get_chat_members.cjs

# 添加群成员
CHAT_ID='oc_xxx' node scripts/im/add_chat_members.cjs <<'EOF'
{ "id_list": ["ou_xxx", "ou_yyy"] }
EOF

# 移除群成员
CHAT_ID='oc_xxx' node scripts/im/remove_chat_members.cjs <<'EOF'
{ "id_list": ["ou_xxx", "ou_yyy"] }
EOF

# 判断是否在群中
CHAT_ID='oc_xxx' node scripts/im/is_in_chat.cjs

# 获取/更新群公告
CHAT_ID='oc_xxx' node scripts/im/get_announcement.cjs
CHAT_ID='oc_xxx' node scripts/im/update_announcement.cjs <<'EOF'
{ ... }
EOF
```

## @提及用户

要在消息中真正 @某人（触发通知），需要先获取其 open_id，再用富文本消息发送：

```bash
# 1. 通过群成员列表获取 open_id
CHAT_ID='oc_xxx' node scripts/im/get_chat_members.cjs
# 返回 items 中每个成员有 member_id（即 open_id）和 name

# 2. 用富文本消息 @该用户
RECEIVE_ID='oc_xxx' RECEIVE_ID_TYPE='chat_id' MSG_TYPE='post' \
CONTENT='{"zh_cn":{"title":"","content":[[{"tag":"at","user_id":"ou_xxx"},{"tag":"text","text":" 你好"}]]}}' \
node scripts/im/send_message.cjs
```

纯文本消息中写 `@姓名` 不会触发通知，只是普通文字。必须用 `post` 类型 + `at` tag。

## 注意事项

- `RECEIVE_ID_TYPE` 可选值：chat_id, open_id, user_id, email
- `MSG_TYPE` 可选值：text, post, interactive, image, file, audio, media, sticker
- `CONTENT` 是 JSON 字符串，不同 MSG_TYPE 对应不同结构
- 发送图片消息需先用 `upload_image.cjs` 获取 `image_key`，再发送 `{"image_key":"xxx"}`
- 给个人发私信需要用户先在 i讯飞中打开过与机器人的对话（创建 DM 线程），否则报 `Bot has NO availability to this user`
- `search_chats` **只能搜到机器人已加入的群**，未加入的群不会出现在搜索结果中（返回空列表）。如需加入新群，需群主在 i讯飞客户端手动添加机器人
