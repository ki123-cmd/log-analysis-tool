# CLS Playwright Retriever（已降级备查 / 历史参考）

> ⚠️ **已降级（2026-07-23）**：生产主用平台已切换为**白泽**（见 `retrievers/baize_retriever.md`）。本文件保留作历史参考/备查，**不再是生产主用路径**。仅当明确回退到 CLS（`TPD_LOG_SOURCE=cls-web`）时才适用以下内容。

腾讯云 CLS **私有化部署**的检索实现。生产平台无 OpenAPI/密钥入口,MCP 走不通,改由 **Playwright 接管已登录会话**直接驱动检索页。**2026-07-22 在生产 `aicorr-c` 日志集端到端验证通过（白泽上线前的主用路径）。**

## 触发条件
环境变量 `TPD_LOG_SOURCE=cls-web`（已降级，仅回退备查用）。

## 为什么不用 MCP
生产平台 `https://datasight-1334049535.clsconsole.tencent-cloud.com/` 是 CLS 私有化部署:
- 账号密码本地登录,非腾讯云公有云 SSO。
- 控制台无「访问密钥」管理页,无 OpenAPI 入口 → 拿不到 SecretId/Key,也没有 endpoint 给 MCP 指。
- 域名 `1334049535` 是独立 APPID,公有云 MCP 密钥属于别的账号,`SearchLog` 报 `TopicNotExist`。

→ 唯一可行通道:用户账号密码手动登录后,Playwright 复用会话抓页面。见 [[prod-cls-via-playwright]]。

## 连接信息
- **平台**：`https://datasight-1334049535.clsconsole.tencent-cloud.com/cls/search`
- **地域**：`ap-beijing`（北京，144 个主题）
- **日志集**：`ai-log`
- **认证**：用户在浏览器手动账号密码登录，skill 只接管已登录会话（同 `references/session-auth.md` 的会话接管，只是登录方式是账号密码不是 SSO）

### 🗺️ 产品线/功能 → 主题映射表（闸门② 查此表放行；随实测增补）
**这是环境地图,与流程解耦。命中即拿 topic_id 直接检索;未命中 → 闸门② 停,不猜不试。**

| 功能/产品线 | 日志集/主题 | topic_id | 索引态 | 保留期 | 实测来源 |
|---|---|---|---|---|---|
| 学习机·拼音/口语评测(熊小球等) | ai-log / 口语学习C端新 | `11ccc845-5cf5-4c39-bfe7-e2767a3a1d9d` | traceId 可查 | ≥6天(实测7-16可查) | 51408 命中4条 ✅ |
| 易听说·英文评测 | ai-log / 口语学习GB端新 | `1dc098e9-b8fe-424e-a99b-f7b5a807c4f4` | traceId 可查 | ~7天(实测7-16有、7-15无) | 51198 已验证主题,日志已过期 ✅ |

> **以上是已确认的映射。** 其余产品线(学习机作文批改/百科问答、屏上批改OCR 等)**映射未知 → 闸门②停**。
> 
> **映射维护规则（2026-07-23 严格化）**：
> - topic_id 一旦实测拿到就**立即写入此表**,不用每次展开树点击。
> - 保留期通过「查 N 天前有数据、查 N+1 天前无数据」推断，或查看 CLS 控制台配置确认。
> - **遇到新产品线/功能时，禁止手动探索后直接检索**——必须先更新此映射表，再进检索流程。
> - 理由：强制维护映射表，避免重复探索；防止"查错主题"伪装成"无日志"。

### 其他已见主题（非映射,仅备查,勿据此猜产品线）
`tg-tx-aicorr-c-{luke,r2d2,c3po}-*`(luke traceId 已索引、保留期3-4天)、ai-log 下 智批改平台1.0(`c0746562-...`,traceId索引/全文未索引)、口语学习干预平台/AI能力平台2.0(全无索引,查不了)。

## 🚨 检索姿势:走「语句模式」提交 CQL，禁止拼 filters（2026-07-22 血泪修正）

**根因教训**：CLS 检索页有两种查询构造方式，二者不等价：
- **语句模式**：你写一条 CQL（如 `traceId:tencentyun@f6a6d1ee-...`），平台**原样执行**。✅ 对 traceId 能精确命中。
- **交互模式**：UI 表单填「字段+关系+值」，平台**替你生成**一条 CQL。拼 `interactiveQueryBase64` 里的 `filters` INCLUDE 结构走的就是这条路。

**实测事故**：拼 `filters` INCLUDE 查 `tencentyun@f6a6d1ee-...` → **0 条**；用户在语句模式 `traceId:tencentyun@f6a6d1ee-...` → **查到**。同一条 trace、同一主题，交互 filter 因 `@` 分词/转义生成出的 CQL 与语句模式不同，把结果匹空了。**别再拿 filters INCLUDE 查含 `@` 的 traceId。**

→ **正确做法：一律走语句模式，把 `traceId:tencentyun@<uuid>` 作为 CQL 语句提交。** 与 MCP 版「traceId 用短语检索避 `@` 分词坑」同源（见 [[cls-env-verified]]），只是 Playwright 侧要落在「语句模式输入框 / 承载原始语句的 URL 参数」，不是 `filters`。

## URL 参数（实测）
| 参数 | 含义 | 示例 |
|---|---|---|
| `region` | 地域 | `ap-beijing` |
| `topic_id` | 日志主题 ID | `9f96...cf4496` |
| `time` | 时间窗 | `now/d,now/d`（今天）；也可传毫秒时间戳对 |
| `queryBase64` | **语句模式**的 CQL 语句(base64) | `base64("traceId:tencentyun@<uuid>")`（2026-07-22 实测坐实,见 Step 2） |
| `interactiveQueryBase64` | 交互模式的 filters/sql(base64) | **只用于「查全部」基线**(空 filters+空 sqlStr) |

> traceId 检索**用 `queryBase64`(语句模式)**,不要用 `interactiveQueryBase64` 的 filters 承载——filter 对 `@` 静默匹空(实测事故根因)。两参数互斥:切语句模式后 `interactiveQueryBase64` 消失、换成 `queryBase64`。

## 检索流程（实测有效）

### Step 0：会话探测
`browser_navigate` 到检索页;若被弹到 `/login` → 优雅重登（提示用户手动登录后回「继续」），不代填账号密码。

### Step 1：选主题 → 拿 topic_id
- 左侧日志集树展开 `ai-log`，点目标主题（按服务名选 luke/r2d2/c3po）。
- 或已知 topic_id 直接拼进 URL。
- 页面面包屑确认当前主题：`ai-log / tg-tx-aicorr-c-luke-biz-log`。

### Step 2：提交检索语句（语句模式，非 filters）
基础 URL 带 region/topic_id/time：
```
https://datasight-1334049535.clsconsole.tencent-cloud.com/cls/search
  ?region=ap-beijing
  &topic_id=<主题ID>
  &time=<起>,<止>            ← 故障时间±窗口,或 now/d
  &topicType=log
```
语句模式的检索语句编码进 URL 的 **`queryBase64`** 参数（2026-07-22 实测坐实）：
```
&queryBase64=<base64(CQL语句)>
```
- `queryBase64` = 对 CQL 语句本身做 base64。例：CQL `traceId:tencentyun@f6a6d1ee-5cbb-4286-ac35-e8a3ca1c2510` → base64 `dHJhY2VJZDp0ZW5jZW50eXVuQGY2YTZkMWVlLTVjYmItNDI4Ni1hYzM1LWU4YTNjYTFjMjUxMA`。
- 编码：`btoa(unescape(encodeURIComponent(cql)))`；`&multiple=false` 时是单主题。
- **切语句模式后 URL 的 `interactiveQueryBase64` 消失、换成 `queryBase64`** —— 两者互斥,分别对应交互模式/语句模式。

**自动化姿势（直接构造 URL,无需 UI 操作）**：
```js
const cql = `traceId:tencentyun@${uuid}`;
const q = btoa(unescape(encodeURIComponent(cql)));
const url = `https://datasight-1334049535.clsconsole.tencent-cloud.com/cls/search`
  + `?region=ap-beijing&topic_id=${topicId}&time=${from},${to}`
  + `&topicType=log&multiple=false&queryBase64=${q}`;
// browser_navigate(url) → wait → 读「日志条数」+ 原始日志行
```
（`@` 已实测可直接写；若某主题仍空可试双引号短语 `traceId:"tencentyun@<uuid>"` 再编码。）

### Step 3：读结果 —— 🥇 首选 fetch `SearchLog` 接口（2026-07-22 实测通过）
**别抓渲染文本。** 页面查询时打的是 `POST /api/cls?i=cls/SearchLog`,返回**结构化 JSON**(`LogJson` 是干净字段),直接 `browser_evaluate` 内 fetch 即可——快一个量级、拿全量、字段免正则。**先 navigate 到检索页(建立会话上下文)**,再在页面内 fetch:
```js
async () => {
  const body = {
    service:"cls", region:"ap-beijing", action:"SearchLog", version:"2020-10-16",
    data:{
      Query: `traceId:tencentyun@${uuid}`,   // CQL,与语句模式同款,@ 直接写
      From: <起毫秒>, To: <止毫秒>,
      SamplingRate:1, QueryOptimize:0, SyntaxRule:1,
      Limit:100, Sort:"asc",                 // asc=时序正序,调用链可读
      HighLight:false, TopicId:"<topicId>", UseNewAnalysis:true
    }
  };
  const r = await fetch('/api/cls?i=cls/SearchLog', {   // uin 可省
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify(body), credentials:'include'
  });
  const j = await r.json();
  return (j.Response?.Results||[]).map(x => {
    const log = JSON.parse(x.LogJson);
    return { time:x.Time, topic:x.TopicName, ...log };  // 已是结构化对象
  });
}
```
- 命中数 = `Results.length`；每条 `LogJson` parse 后即归一化源。
- 报错(未索引等)在 `j.Response` 缺失 / 顶层 error 字段,带 RequestId——同页面报错含义。

### Step 3-回退：页面渲染（接口不可用时才用）
```
browser_navigate(queryBase64 URL) → browser_wait_for
```
读「日志条数」heading + `browser_evaluate` 抓 innerText 切分。仅当 fetch 被拦时兜底。

## ⚠️ 关键坑:字段索引（实测,决定成败）
生产 topic 的字段**不一定建了索引**。实测原始链接的过滤字段 `context.response_body_field1` 报错:
```
SyntaxError [field: context.response_body_field1, can not search on this field,
since it is not indexed] RequestId:[...]
```
- 这是**查询错误不是权限错误**(带 RequestId,说明打到了后端)。
- **索引能力逐主题不同(实测撞到三种态)**:检索前必须对**当前主题**确认,不能想当然:
  - luke 系列:`traceId` 字段**已索引**,语句模式可查
  - 口语学习干预/AI能力平台2.0:**全文与字段都没索引** → 任何查询直接报错,此主题查不了
  - 智批改平台1.0:`traceId` 字段**已索引**,但**全文没索引** → 只能字段/语句模式,不能全文
- 未索引字段/主题 → 换已索引主题,或请运维建索引(**只对新日志生效,历史不追溯**)。
- 空结果/报错归因顺序:先空查询确认时间窗内主题有数据 → 用一条**该主题已知存在**的 trace 验证查询姿势 → 再区分「主题无索引 / 字段未索引 / 时间窗错 / 主题错 / 确实无日志」。
  - ⚠️ **归因陷阱(实测栽过)**:「用另一条 trace 命中」只证明姿势对**那条**有效,**不等于**目标 trace 不存在。交互 filter 对 `@` 会静默匹空——换语句模式再验证一次,别急着判「无日志」。

## LogRow → 归一化记录映射
```
页面渲染行                        归一化记录
------------------------------   ------------------------
timestamp:<ISO>               →  time
level 字段                     →  level
service/来源主题                →  service（无显式字段时用 topic 名兜底）
message / request 主体          →  message
整条渲染文本或该行 JSON          →  raw
```
④ 分析只吃归一化记录,对来源(MCP/Playwright)无感知——接口形状不变。

## 检索硬规则（承袭 spec）
1. **会话不代劳**：账号密码由用户手动登录,skill 只接管。
2. **traceId 必要条件**：无 traceId 不进检索,改由 `utilities/notify_creator.py` 讯飞通知创建人补（见 `clue-extraction.md`「无 traceId 的处理」）,不按时间粗筛。
2a. **走语句模式提交 CQL**：traceId 检索一律用语句模式 `traceId:tencentyun@<uuid>`,**禁止拼 `interactiveQueryBase64` 的 filters INCLUDE**（对 `@` 会静默匹空,实测查空事故根因）。
3. **检索前确认字段索引**：索引能力逐主题不同,报错≠无日志;先探当前主题索引态。
4. **确认保留期**：故障时间早于保留期 → 报「日志已过保留期」,不给空结果结论。见 [[log-retention-blocker]]。
5. **时间戳走工具换算**,不心算。
6. **空结果归因**：先全量查确认主题有数据,再逐项排除。

## 与 MCP 版对照
| 能力 | MCP（`cls_retriever.md`,仅个人测试账号可用） | Playwright（本文件,生产可用） |
|---|---|---|
| DescribeIndex | MCP 工具 | 页面字段列表 / 索引配置页 |
| 时间戳换算 | ConvertTimeStringToTimestamp | 同（可复用 MCP 纯换算工具，或直接用 now/d） |
| SearchLog | MCP SearchLog | 构造 URL + 读页面 |
| 读结果 | 返回 JSON | browser_evaluate 抓 innerText |

> MCP 版保留用于个人测试账号/离线;生产一律走本文件。
