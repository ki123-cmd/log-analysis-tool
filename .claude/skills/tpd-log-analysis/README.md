# TPD 线上问题日志辅助分析 Skill

> 本文件是**人读的项目说明**（目录导览 + 协作方式）。
> **执行规则以 `skill.md` 为唯一权威**——触发条件、五步流程、全局硬规则都在那里，本文件不重复，改规则只改 `skill.md`。

## 这个 skill 做什么

排查一条 TPD 线上问题：从问题编号出发，Playwright 接管用户已登录会话 → 提取定位线索（traceId + 故障时间）→ 到 CLS 检索日志 → 「症状→证据→根因→修复方向」四段式分析 → 把三个定性字段回写 TPD（需用户确认）。

分析交付给人，回写前必须等用户确认；证据不足时如实标注，绝不臆断。

## 当前状态（v1.0，2026-07-22）

整条流水线机制已端到端跑通（真实问题 51198 / 51408）：

| 环节 | 状态 |
|---|---|
| ① 会话接管 | ✅ Playwright 复用 Edge 已登录会话，实测通过 |
| ② 提取线索 | ✅ 走 TPD JSON 接口批量拉取，双源扫 description + 备注 |
| ③ 检索日志 | ✅ **生产 CLS 私有化部署**，Playwright 驱动检索页直达 `ai-log` 日志集 |
| ④ 分析 | ✅ 基于真实 CLS 日志产出四段式报告 |
| ⑤ 回写 | ✅ 实测 51408 三字段回写路径通 |

**数据源已打通**，检索默认走 `TPD_LOG_SOURCE=cls-web`（生产 Playwright）。仍在积累的是**产品线→主题映射表**（见 `retrievers/cls_playwright_retriever.md`），映射未知的产品线会在闸门②停下。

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
│   ├── cls_playwright_retriever.md ← 【生产主用】私有化 CLS + 产品线→主题映射表（权威）
│   ├── cls_retriever.md           ← 公有云 CLS MCP，仅个人测试账号可用
│   └── mock_retriever.md          ← 离线占位，无网络/纯演示后半链时用
├── knowledge-base/                 ← 根因知识库（边用边长，不预先编纂）
│   ├── INDEX.md                   ← 使用说明与条目生命周期
│   ├── failure-modes/             ← 已验证失效模式（一文件一模式）
│   │   └── template.md
│   └── drafts/                    ← 草稿区（历史批量提取，未验证）
├── utilities/                      ← 辅助规则（正则、时间窗、归一化映射）
│   └── README.md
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
