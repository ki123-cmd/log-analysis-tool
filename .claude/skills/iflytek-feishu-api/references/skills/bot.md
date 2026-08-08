---
name: iflytek-feishu-api:bot
description: "Bot 机器人信息 API：获取当前应用机器人信息。1 个脚本。"
---

# Bot 机器人 API

> 获取当前应用的机器人信息，1 个脚本。

## 获取机器人信息
```bash
node scripts/bot/get_bot_info.cjs
# 无需参数，使用 config.json 中的应用凭证
# 输出: { app_name, avatar_url, open_id, ... }
```
