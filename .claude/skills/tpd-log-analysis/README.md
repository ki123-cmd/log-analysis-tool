# TPD 线上问题日志辅助分析 Skill

> 本文件是**人读的项目说明**（目录导览 + 协作方式）。
> **执行规则以 `skill.md` 为唯一权威**——触发条件、五步流程、全局硬规则都在那里，本文件不重复，改规则只改 `skill.md`。

## 这个 skill 做什么

排查一条 TPD 线上问题：从问题编号出发，Playwright 接管用户已登录会话 → 提取定位线索（traceId + 故障时间）→ 凭 traceId 到白泽日志平台检索日志 → 「症状→证据→根因→修复方向」四段式分析 → 把三个定性字段回写 TPD（需用户确认）。

分析交付给人，回写前必须等用户确认；证据不足时如实标注，绝不臆断。

## 当前状态（2026-07-23）

| 环节 | 状态 |
|---|---|
| ① 会话接管 | ✅ Playwright 复用 Edge 已登录会话，实测通过 |
| ② 提取线索 | ✅ 走 TPD JSON 接口批量拉取，三源扫 `info.data.description` + `info.data.remark` + `remark/list` 接口，另取附件名（整机日志包只记文件名）；三源无 traceId → 讯飞通知创建人补（`utilities/notify_creator.py`） |
| ③ 检索日志 | ✅ **生产主用平台为白泽**（`baize.changyan.com`），凭 traceId 查；交互已固化到 `scripts/baize_query.py`（日期框直填/服务类型下拉/traceID+SN 文本框）。平台约束：单次日期范围 ≤1 天、查不到缩小范围/加筛选多查、仅近 1 个月。原 CLS 检索页已降级备查 |
| ④ 分析 | ✅ 基于归一化日志产出四段式报告 |
| ⑤ 回写 | ✅ 实测 51408 三字段回写路径通 |

检索默认走白泽（`scripts/baize_query.py`）。白泽看板地址可通过环境变量 `BAIZE_DASHBOARD_URL` 覆盖，默认已内置生产环境。检索交互已在脚本中固化，回退时参考 `retrievers/baize_retriever.md`。

## 目录结构

```
.claude/skills/tpd-log-analysis/
├── skill.md                        ← 【权威入口】触发规则 + 五步流程 + 全局硬规则
├── references/                     ← 分步流程指令（执行前必读，只讲"怎么做"）
│   ├── session-auth.md            ← ① 会话接管（SSO/账密 + Playwright）
│   ├── clue-extraction.md         ← ② 提取线索（traceId + 时间，含闸门①②）
│   ├── log-retrieval.md           ← ③ 检索日志（Retriever 抽象 + 来源切换）
│   ├── analysis.md                ← ④ 四段式分析 + 三字段预填包
│   └── writeback.md               ← ⑤ 回写三字段（纯页面操作）
├── retrievers/                     ← 日志检索实现 + 环境地图（"环境是什么样"）
│   ├── baize_retriever.md         ← 【生产主用】白泽看板，凭 traceId 查（交互姿势待实测）
│   ├── cls_playwright_retriever.md ← 【已降级备查】私有化 CLS + 产品线→主题映射表
│   ├── cls_retriever.md           ← 公有云 CLS MCP，仅个人测试账号可用
│   └── mock_retriever.md          ← 离线占位，无网络/纯演示后半链时用
├── knowledge-base/                 ← 根因知识库（边用边长，不预先编纂）
│   ├── INDEX.md                   ← 使用说明与条目生命周期
│   ├── failure-modes/             ← 已验证失效模式（一文件一模式）
│   │   └── template.md
│   └── drafts/                    ← 草稿区（历史批量提取，未验证）
├── utilities/                      ← 辅助规则（正则、时间窗、归一化映射）+ 脚本
│   ├── README.md
│   └── notify_creator.py           ← 缺 traceId 时讯飞通知创建人补充
└── scripts/
    └── smoke_test.py              ← 离线自检：正则/时间窗/归一化映射

.claude/hooks/                      ← Hook 系统（知识库校验、空结果归因等）
```

references 与 retrievers 的分工：**references 讲"怎么做"（流程步骤），retrievers 讲"环境长什么样"（连接信息、主题映射、URL 参数）**。流程与环境地图解耦，环境变了只改 retrievers。

## 知识库沉淀

首次真实排查完成后：
1. 基于 `failure-modes/template.md` 生成候选条目
2. 用户复核确认症状、根因、来源单号
3. `Write` 写入 `failure-modes/<新条目>.md`，`status: candidate`
4. Git commit：`Add failure mode: <symptom> (source: OI<id>)`

后续遇到类似症状：`Grep` 搜知识库 → `Read` 匹配条目 → 引用已验证根因，命中多次后置信度演进。详见 `knowledge-base/INDEX.md`。

## 离线自检

`python scripts/smoke_test.py` 可无网络校验三块纯逻辑：traceId 白名单正则、时间窗计算、LogJson→归一化映射。改动这些规则后先跑一遍。

## 协作

- 维护者：skwu3
- OpenSpec 提案：`openspec/`（项目根目录）
- Git 仓库：`D:/log-analysis-tool/`
