# 日志检索 skill 合集

基于 Claude Code 的一组日志检索/告警查看 skill。核心思路是"先查大数据平台通用日志，够用就停，不够用再级联查具体团队的专属日志平台"，所有结论只依据本次实际查到的记录，证据不足时会明确说明，不编造日志或根因。

## 前置条件

1. 已安装 [Claude Code](https://github.com/anthropics/claude-code)，并在本项目根目录启动。
2. `.mcp.json`（本地文件，不进 git，见下方说明）配置好用到的 MCP server：
   - `playwright` / `playwright-isolated`：Playwright MCP，`log-search` 用独立的 `playwright-isolated`（`--isolated`，每次全新隔离浏览器上下文，不落盘登录态）。
   - `elasticsearch`：仅作为连接参数存储供 `recommend-log-search` 读取（该 skill 走 curl 直连 REST API，不通过 MCP 工具调用 ES）。
3. 各平台的登录态由你在浏览器里手动维护（登录、验证码、多因素认证均需人工完成，任何 skill 都不会代填账号密码）。

## `.mcp.json` 说明

`.mcp.json` 已从 git 跟踪中移除并加入 `.gitignore`，因为里面可能包含明文密码（如 `ES_PASSWORD`）。这个文件仍然需要存在于项目根目录，只是不会被提交。首次在新环境使用时，需要手动创建/补全 `.mcp.json`，包含：

```json
{
  "mcpServers": {
    "playwright": {
      "command": "npx",
      "args": ["-y", "@playwright/mcp@0.0.78", "--browser", "msedge"]
    },
    "playwright-isolated": {
      "command": "npx",
      "args": ["-y", "@playwright/mcp@0.0.78", "--browser", "msedge", "--isolated"]
    },
    "elasticsearch": {
      "command": "npx",
      "args": ["-y", "@elastic/mcp-server-elasticsearch"],
      "env": {
        "ES_URL": "<推荐团队 ES 地址>",
        "ES_USERNAME": "<用户名>",
        "ES_PASSWORD": "<密码>"
      }
    }
  }
}
```

按需增删：只用到大数据平台检索的话可以不配 `elasticsearch` 块。

## 已接入的 skill

| skill | 覆盖范围 | 触发方式 |
|---|---|---|
| `unified-log-search` | 编排入口：先查大数据平台（白泽+eduaiplat），按规则判断要不要级联查团队专属平台，检索完给出结论性分析 | 用户没指定具体平台，只想"查一下这个 traceId 有没有问题"时使用 |
| `log-search` | 大数据平台通用日志检索：白泽（baize.changyan.com）+ eduaiplat 大模型应用开发平台 | 用户明确只查某个大数据平台时直接用 |
| `recommend-log-search` | 推荐团队专属日志：自建 ES（Skynet 告警链路）+ Web 日志管理台 jyfs-trace | 用户明确提到"推荐团队"/"ES" 时直接用 |
| `alarm-detail-lookup` | 统一运维监控平台(monitor.zhixue.com/uoamp-end) 告警详情弹窗读取 | 用户要看某条告警的详情时使用 |

## 预留、尚未实现的团队 skill

以下四个团队在 `unified-log-search` 的路由表里已经预留了位置，但专属检索 skill 还没有实现。对应文件夹里只有 `NOTES.md`（记录接入前需要确认的信息），没有 `SKILL.md`，不会被当作可用 skill 加载：

- `fuxue-log-search`（辅学团队）
- `pigai-log-search`（批改团队）
- `tuwen-log-search`（图文团队）
- `kouyu-log-search`（口语团队）

命中这些团队时，`unified-log-search` 会如实告知"该团队专属日志检索 skill 尚未接入，只能查到大数据平台这一层"，不会虚构调用。等某个团队的 skill 实际写好后，把 `unified-log-search/SKILL.md` 第 5 节路由表对应行的"待接入"改成实际 skill 名即可接入，不需要改判定逻辑。

## 使用方法

在 Claude Code 会话中直接用自然语言描述需求即可，例如：

```
帮我查一下这个 traceId 的日志：xxx，日期 2026-08-07
这个 traceId 报错了，查一下原因：xxx
查一下推荐团队 ES 里这个 traceId：xxx
处理一下序号 3 那条告警
```

会根据描述自动匹配到对应 skill；不确定查哪个团队/平台时会先问你，不做模糊猜测或多团队试探性查询。

## 输出与落盘

各检索 skill 查到的完整原始记录都会落盘到项目根目录下 `./log-search-output/`（已加入 `.gitignore`，包含真实生产日志数据，不会被提交），对话里只展示汇总统计和落盘路径。
