# TPD 线上问题分析工具

基于 Claude Code + Playwright MCP 的排障 skill：接管你在浏览器中已登录的 TPD / 白泽会话，自动提取工单线索、查询白泽日志、生成技术根因与工单流转分析报告，经你确认后还可发送补充通知、回写 TPD 定性字段，或把结论沉淀到知识库。

所有结论只依据本次查到的日志与工单数据，证据不足时会明确说明，不编造日志或根因。

## 前置条件

1. 已安装 [Claude Code](https://github.com/anthropics/claude-code)，并在本项目根目录启动。
2. `.mcp.json` 已配置好 Playwright MCP（用系统 Edge，并注入 `.claude/skills/tpd-log-analysis/scripts/browser-evaluate.cjs` 运行时），首次使用前需要 `npm install`（或让 MCP 自动通过 `npx` 拉取依赖）。
3. 在 MCP 接管的 Edge 浏览器中手动登录 `tpd.changyan.cn` 和 `baize.changyan.com`（登录、验证码、多因素认证均需人工完成，skill 不会代填账号密码）。

## 在其他项目中使用

1. 把 `.claude/skills/tpd-log-analysis/` 整个文件夹复制到目标项目的 `.claude/skills/` 目录下。
2. 把本仓库 `.mcp.json` 中 `playwright` 这段 MCP 配置一起复制到目标项目的 `.mcp.json`，并确认 `--init-script` 路径（`.claude/skills/tpd-log-analysis/scripts/browser-evaluate.cjs`）相对目标项目根目录仍然有效；如果放置的相对路径不同，需要同步改这里的路径。

配置完成后重启 Claude Code / MCP，再按下面的“使用方法”触发 `/tpd-log-analysis`。

## 使用方法

在 Claude Code 会话中输入：

```
/tpd-log-analysis <工单信息>
```

`<工单信息>` 支持以下几种输入方式：

- TPD 详情页链接
- TPD 内部数字 ID（如 `52140`）
- OI 业务编号（如 `OI2080868055252213760`）
- `OnlineBugId:<ID>` 形式（如 `OnlineBugId:52140`）
- traceId + 故障日期（无工单时也可以直接查日志）

示例：

```
/tpd-log-analysis 分析OnlineBugId:52140
```

skill 会依次完成：

1. 校验 Playwright MCP 会话与登录态；
2. 打开工单详情页，提取描述、备注中的 traceId 和故障时间；
3. 到白泽查询对应日期的日志，读全分页；
4. 对每个 traceId 分别给出技术证据链与根因判断（已证实 / 有证据支持 / 分析假设 / 证据不足 / 证据冲突）；
5. 结合工单流转信息（处理人、状态、关键时间节点）给出建议动作。

如果 traceId 或日期存在歧义（比如多个候选日期），会先列出候选让你确认，不会自动全量查询。

## 写操作（需你显式确认）

以下操作默认不会自动执行，只有你明确要求时才会触发：

- 发送补充通知（缺 traceId 时提醒创建人）
- 回写 TPD 的“问题归属 / 问题分类 / 根本原因”等定性字段
- 把经人工审核的结论写入知识库

结论为“分析假设”“证据不足”“证据冲突”时不会被写入知识库。

## 目录结构

```
.claude/skills/tpd-log-analysis/
├── SKILL.md                  # skill 入口与流程定义
├── references/                # 各阶段的详细规则（登录态、提取、检索、分析、回写等）
├── retrievers/                 # 白泽查询协议
├── scripts/browser-evaluate.cjs  # 注入浏览器的运行时（globalThis.__tpdLogSkill）
├── utilities/                  # 通知等辅助脚本
└── tests/                      # 运行时与工具脚本的测试
```
