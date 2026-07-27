# 环境入口

- TPD 详情页：`https://tpd.changyan.cn/ppm-web/devmanagement/onlineQuestion/Detail?id=<ID>&pageSize=15`
- 白泽日志看板：`https://baize.changyan.com/shareDashboard/d84da9ecd5d04d7cb1406c1ac79a4105?type=NONE`

TPD 页面内 API 使用相对路径，由当前页面的 `location.origin` 决定域名。

项目 `.mcp.json` 通过 Playwright MCP `--init-script` 直接加载 `scripts/browser-evaluate.cjs`。浏览器调用只使用 `globalThis.__tpdLogSkill` 暴露的短方法，不在运行时生成或复制完整函数源码。
