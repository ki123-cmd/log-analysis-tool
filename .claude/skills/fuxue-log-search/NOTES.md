# fuxue-log-search（辅学团队专属日志检索）—— 预留，尚未实现

这个文件夹目前只是占位，**没有 `SKILL.md`，不会被当作可用 skill 加载**。等辅学团队的日志系统接入方式确认后，再参照 `recommend-log-search/SKILL.md` 的结构写一份正式的 `SKILL.md`。

## 写正式 skill 前需要确认的信息

- 日志系统类型：ES？还是页面化后台（像推荐团队的 `jyfs-trace`）？还是别的存储？
- 连接方式：REST 直连 / MCP server / Playwright 操作页面？
- 鉴权方式：账号密码、Token、还是像 `jyfs-trace` 一样无需登录？
- 索引名/接口路径规则，及是否按日期滚动
- traceId（或等价标识）在该系统里的字段名，实测验证过再写进 skill，不要凭猜测写死
- 日期/时区换算规则（参考 `recommend-log-search` 第 4 节：索引按北京时间分天，`@timestamp` 是 UTC 这类坑）
- 查不到时的兜底策略（是否需要 ±1 天兜底，兜底粒度按索引/数据源分别判断还是统一判断）
- 落盘规则、输出目录、文件命名（沿用 `./log-search-output/` 目录 + `<traceId>_<数据源标识>_<时间戳>.json` 的既有约定，保持和其他团队 skill 一致，除非该团队数据源有特殊要求）

## 接入后需要同步更新的地方

- `unified-log-search/SKILL.md` 第 5 节团队路由表：把"辅学团队"这一行的"对应 skill"列从"待接入（尚未创建）"改成 `fuxue-log-search`。
- 本文件可以删除或保留作为历史记录，视团队习惯而定。

## 参考模板

结构和写法参考同目录下的 `../recommend-log-search/SKILL.md`（推荐团队的实现，覆盖 ES 直连 REST API + Web 管理台 REST 接口两种数据源的写法可以直接照搬骨架）。
