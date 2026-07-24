# Skill Visualizer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a `skill-visualizer` skill that renders any target skill's structure (file tree, reference relationships, content index, workflow steps) into a single self-contained static HTML file.

**Architecture:** The skill is "embedded logic" — a set of markdown instruction files (`skill.md` + `references/*.md`) that Claude follows using its own Read/Glob/Write tools, with zero runtime dependencies. The one concrete code artifact is a static HTML **template** (`templates/structure-template.html`) containing all layout, inline CSS (light/dark via CSS variables), and inline JS (tab switching, collapse, theme toggle, search). Claude scans the target skill, builds HTML fragments, and substitutes them into the template's placeholder tokens (`{{TOKEN}}`). This keeps output deterministic, token-cheap, and browser-testable.

**Tech Stack:** Markdown (skill instructions), HTML5 + vanilla CSS + vanilla JS (template, no external libraries or CDN). Verification via opening the generated file in a browser; optionally the project's Playwright MCP for automated interaction checks.

## Global Constraints

- Output is a **single** static HTML file — all CSS and JS inline, no external/CDN references, offline-openable. (Copied from spec: "输出形式：单个纯静态 HTML 文件（无需服务器、离线可用）".)
- **Zero runtime dependencies** — no Python/Node scripts; Claude uses Read/Glob/Write only. (Spec: "实现方式：Skill 内嵌逻辑（零依赖）".)
- Skill lives at `.claude/skills/skill-visualizer/`.
- Skill frontmatter must include `name`, `description`, `license: MIT`, and `metadata` (author `skwu3`, version `"1.0"`, status `active`) — matching the repo's existing `tpd-log-analysis` skill convention.
- All user-facing skill text in Chinese (matching repo convention); code identifiers and placeholder tokens in English.
- Theme values are exactly `light` and `dark`; applied via `data-theme` attribute on `<html>`.
- Color palette (verbatim from spec): file blue `#3b82f6`, reference purple `#8b5cf6`, workflow green `#10b981`, markdown orange `#f59e0b`, code red `#ef4444`.

## Placeholder Token Contract

The template `templates/structure-template.html` contains exactly these substitution tokens. Every task that produces or consumes a fragment MUST use these exact names:

| Token | Filled with |
|-------|-------------|
| `{{SKILL_NAME}}` | Target skill name (from `skill.md` frontmatter `name`) |
| `{{SKILL_DESCRIPTION}}` | Frontmatter `description` (HTML-escaped) |
| `{{SKILL_VERSION}}` | Frontmatter `metadata.version`, or `—` if absent |
| `{{DEFAULT_THEME}}` | `light` or `dark` (the `--theme` param value) |
| `{{GENERATED_AT}}` | Generation timestamp `YYYY-MM-DD HH:MM` |
| `{{FILE_COUNT}}` | Integer count of scanned files |
| `{{FILE_TREE_HTML}}` | Nested `<ul>`/`<details>` fragment (Task 6 §file tree) |
| `{{REFERENCE_TREE_HTML}}` | Nested `<ul>` reference tree fragment (Task 6 §reference tree) |
| `{{CONTENT_INDEX_HTML}}` | Per-file heading index fragment (Task 6 §content index) |
| `{{WORKFLOW_HTML}}` | Workflow step cards + flow diagram fragment (Task 6 §workflow) |

---

### Task 1: HTML template skeleton (structure + CSS variables + theme)

Build the static template shell with header, nav, four content sections, footer, and the full light/dark CSS-variable palette. No JS yet.

**Files:**
- Create: `.claude/skills/skill-visualizer/templates/structure-template.html`

**Interfaces:**
- Consumes: nothing (first task).
- Produces: template file containing all tokens from the Placeholder Token Contract; `data-theme` on `<html>`; CSS variables `--bg-primary`, `--bg-secondary`, `--bg-accent`, `--text-primary`, `--text-secondary`, `--text-muted`, `--color-file`, `--color-reference`, `--color-workflow`, `--color-markdown`, `--color-code`, `--border`, `--shadow`; nav buttons with `data-tab` attributes (`tree`, `refs`, `content`, `workflow`); sections with matching `id`s.

- [ ] **Step 1: Create the template head, header, and nav**

Create `.claude/skills/skill-visualizer/templates/structure-template.html`:

```html
<!DOCTYPE html>
<html lang="zh" data-theme="{{DEFAULT_THEME}}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Skill: {{SKILL_NAME}}</title>
<style>
:root {
  --bg-primary:#ffffff; --bg-secondary:#f5f7fa; --bg-accent:#e8f4f8;
  --text-primary:#1a202c; --text-secondary:#4a5568; --text-muted:#a0aec0;
  --color-file:#3b82f6; --color-reference:#8b5cf6; --color-workflow:#10b981;
  --color-markdown:#f59e0b; --color-code:#ef4444;
  --border:#e2e8f0; --shadow:rgba(0,0,0,0.1);
}
[data-theme="dark"] {
  --bg-primary:#1a202c; --bg-secondary:#2d3748; --bg-accent:#374151;
  --text-primary:#f7fafc; --text-secondary:#e2e8f0; --text-muted:#cbd5e0;
  --color-file:#60a5fa; --color-reference:#a78bfa; --color-workflow:#34d399;
  --color-markdown:#fbbf24; --color-code:#f87171;
  --border:#4a5568; --shadow:rgba(0,0,0,0.3);
}
* { box-sizing:border-box; }
body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,"PingFang SC","Microsoft YaHei",sans-serif;
  background:var(--bg-secondary); color:var(--text-primary); line-height:1.6; }
header { background:var(--bg-primary); border-bottom:1px solid var(--border);
  padding:20px 32px; display:flex; justify-content:space-between; align-items:flex-start; gap:16px; }
header .meta h1 { margin:0 0 6px; font-size:22px; }
header .meta .desc { color:var(--text-secondary); font-size:14px; max-width:70ch; }
header .meta .version { color:var(--text-muted); font-size:12px; margin-top:4px; }
#theme-toggle { cursor:pointer; border:1px solid var(--border); background:var(--bg-accent);
  color:var(--text-primary); border-radius:8px; padding:8px 12px; font-size:14px; white-space:nowrap; }
nav { display:flex; gap:4px; padding:0 32px; background:var(--bg-primary); border-bottom:1px solid var(--border); }
nav button { cursor:pointer; border:none; background:transparent; color:var(--text-secondary);
  padding:12px 16px; font-size:14px; border-bottom:3px solid transparent; }
nav button.active { color:var(--text-primary); border-bottom-color:var(--color-file); font-weight:600; }
main { padding:24px 32px; max-width:1100px; }
section.tab-panel { display:none; }
section.tab-panel.active { display:block; }
footer { padding:16px 32px; color:var(--text-muted); font-size:12px; border-top:1px solid var(--border); }
</style>
</head>
<body>
<header>
  <div class="meta">
    <h1>📦 {{SKILL_NAME}}</h1>
    <div class="desc">{{SKILL_DESCRIPTION}}</div>
    <div class="version">version {{SKILL_VERSION}} · generated {{GENERATED_AT}}</div>
  </div>
  <button id="theme-toggle" onclick="toggleTheme()">🌓 主题</button>
</header>
<nav>
  <button data-tab="tree" class="active" onclick="showTab('tree')">📁 文件树</button>
  <button data-tab="refs" onclick="showTab('refs')">🔗 引用关系</button>
  <button data-tab="content" onclick="showTab('content')">📑 内容</button>
  <button data-tab="workflow" onclick="showTab('workflow')">⚙️ 工作流</button>
</nav>
```

- [ ] **Step 2: Verify head/header/nav is valid so far**

Run: `node -e "const s=require('fs').readFileSync('.claude/skills/skill-visualizer/templates/structure-template.html','utf8'); if(!s.includes('{{SKILL_NAME}}')||!s.includes('data-tab=\"workflow\"')) throw new Error('missing tokens'); console.log('OK head/nav')"`
Expected: `OK head/nav`

(If `node` is unavailable, instead Read the file and visually confirm the tokens and nav buttons are present.)

- [ ] **Step 3: Append the four content sections, footer, and JS**

Append to the same file:

```html
<main>
  <section id="tab-tree" class="tab-panel active">
    <input type="text" class="filter" placeholder="🔍 过滤文件…" oninput="filterList('tab-tree',this.value)">
    <div class="tree">{{FILE_TREE_HTML}}</div>
  </section>
  <section id="tab-refs" class="tab-panel">
    <div class="tree">{{REFERENCE_TREE_HTML}}</div>
  </section>
  <section id="tab-content" class="tab-panel">
    <input type="text" class="filter" placeholder="🔍 过滤标题/文件…" oninput="filterList('tab-content',this.value)">
    <div class="content-index">{{CONTENT_INDEX_HTML}}</div>
  </section>
  <section id="tab-workflow" class="tab-panel">
    <div class="workflow">{{WORKFLOW_HTML}}</div>
  </section>
</main>
<footer>共扫描 {{FILE_COUNT}} 个文件 · skill-visualizer</footer>
<script>
function showTab(name){
  document.querySelectorAll('.tab-panel').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('nav button').forEach(b=>b.classList.remove('active'));
  document.getElementById('tab-'+name).classList.add('active');
  document.querySelector('nav button[data-tab="'+name+'"]').classList.add('active');
}
function toggleTheme(){
  const h=document.documentElement;
  h.setAttribute('data-theme', h.getAttribute('data-theme')==='dark'?'light':'dark');
}
function filterList(panelId, q){
  q=q.trim().toLowerCase();
  document.querySelectorAll('#'+panelId+' [data-filterable]').forEach(el=>{
    el.style.display = !q || el.getAttribute('data-filterable').toLowerCase().includes(q) ? '' : 'none';
  });
}
</script>
</body>
</html>
```

Also append these style rules inside the existing `<style>` block (before `</style>`) so the fragment classes render correctly:

```css
.filter { width:100%; max-width:360px; margin-bottom:16px; padding:8px 12px;
  border:1px solid var(--border); border-radius:8px; background:var(--bg-primary); color:var(--text-primary); }
.tree ul { list-style:none; margin:0; padding-left:18px; }
.tree > ul { padding-left:0; }
.tree li { padding:2px 0; font-size:14px; }
.tree .size { color:var(--text-muted); font-size:12px; margin-left:8px; }
.tree .type-markdown { color:var(--color-markdown); }
.tree .type-python, .tree .type-code { color:var(--color-code); }
.tree .type-file { color:var(--color-file); }
.tree .ref-link { color:var(--color-reference); text-decoration:none; }
.tree .circular { color:var(--color-code); font-weight:600; }
details > summary { cursor:pointer; }
.content-index .file-block { margin-bottom:20px; border-left:3px solid var(--color-file); padding-left:12px; }
.content-index .file-block h3 { margin:0 0 6px; font-size:15px; }
.content-index .h1 { font-weight:600; }
.content-index .h2 { padding-left:16px; color:var(--text-secondary); }
.content-index .h3 { padding-left:32px; color:var(--text-muted); font-size:13px; }
.workflow .step { background:var(--bg-primary); border:1px solid var(--border);
  border-left:4px solid var(--color-workflow); border-radius:8px; padding:12px 16px; margin-bottom:10px; }
.workflow .step .num { color:var(--color-workflow); font-weight:700; margin-right:8px; }
.workflow .step .src { color:var(--text-muted); font-size:12px; }
.workflow .flow { margin-top:16px; font-size:16px; color:var(--color-workflow); }
```

- [ ] **Step 4: Verify the full template is well-formed and self-contained**

Run: `node -e "const s=require('fs').readFileSync('.claude/skills/skill-visualizer/templates/structure-template.html','utf8'); for(const t of ['SKILL_NAME','SKILL_DESCRIPTION','SKILL_VERSION','DEFAULT_THEME','GENERATED_AT','FILE_COUNT','FILE_TREE_HTML','REFERENCE_TREE_HTML','CONTENT_INDEX_HTML','WORKFLOW_HTML']) if(!s.includes('{{'+t+'}}')) throw new Error('missing '+t); if(/https?:\/\//.test(s.replace(/lang=.zh./,''))&&!/xmlns/.test(s)) console.warn('check for external refs'); if(!s.trim().endsWith('</html>')) throw new Error('unterminated'); console.log('OK all 10 tokens, closed')"`
Expected: `OK all 10 tokens, closed`

- [ ] **Step 5: Manually open in a browser and confirm empty shell renders**

Open the file in a browser. Because fragment tokens are still literal `{{...}}` text, expect: header shows `📦 {{SKILL_NAME}}`, four nav tabs switch panels on click, theme toggle flips light/dark. This confirms CSS + JS work before any data is injected.

- [ ] **Step 6: Commit**

```bash
git add .claude/skills/skill-visualizer/templates/structure-template.html
git commit -m "feat(skill-visualizer): add static HTML template with theme, tabs, and tokens"
```

---

### Task 2: File-scanner reference

Instruction doc telling Claude how to scan the target skill directory and classify files.

**Files:**
- Create: `.claude/skills/skill-visualizer/references/file-scanner.md`

**Interfaces:**
- Consumes: nothing.
- Produces: a documented procedure that yields the file list + tree data described in the spec's File Scanner component; defines the classification `type` values `markdown` (`.md`), `python` (`.py`), `json` (`.json`), `file` (everything else); defines the exclude globs.

- [ ] **Step 1: Write the reference file**

Create `.claude/skills/skill-visualizer/references/file-scanner.md`:

```markdown
# 文件扫描规则

用 `Glob` 以 `<skill-path>/**/*` 递归列出目标 skill 下所有文件。

## 排除规则（命中即跳过）
- Python：`**/__pycache__/**`、`*.pyc`、`*.pyo`、`*.pyd`、`**/.pytest_cache/**`
- Node：`**/node_modules/**`、`package-lock.json`
- 编辑器：`**/.vscode/**`、`**/.idea/**`、`*.swp`、`*~`
- 系统：`.DS_Store`、`Thumbs.db`
- 临时：`*.tmp`、`*.temp`、`*.log`
- 生成物：目标输出的 HTML 文件本身（避免自引用）

## 文件分类（type 字段）
- `.md` → `markdown`
- `.py` → `python`
- `.json` → `json`
- 其它 → `file`

## 大小
用文件字节数，展示时换算为 KB（1 位小数）。无法读取的文件标记为「无法读取」，size 记 0。

## 主文件
路径为 `<skill-path>/skill.md` 的文件标记 `isMain: true`。

## 边界
- 文件数 > 1000：只保留前 1000 个并在页脚提示「已截断」。
- 二进制/无法解码文件：仅记录路径与大小，不读取内容。
- 软链接：跟随一次，避免无限循环（同一真实路径不重复进入）。

## 输出（供后续步骤使用）
一个文件记录数组，每项含 `path`（相对 skill 根）、`type`、`size`、可选 `isMain`。
以及一棵按目录嵌套的树，供文件树渲染使用。
```

- [ ] **Step 2: Verify the exclude rules and type map are complete**

Run: `node -e "const s=require('fs').readFileSync('.claude/skills/skill-visualizer/references/file-scanner.md','utf8'); for(const k of ['__pycache__','node_modules','markdown','python','json','isMain','1000']) if(!s.includes(k)) throw new Error('missing '+k); console.log('OK scanner ref')"`
Expected: `OK scanner ref`

- [ ] **Step 3: Commit**

```bash
git add .claude/skills/skill-visualizer/references/file-scanner.md
git commit -m "docs(skill-visualizer): add file-scanner reference"
```

---

### Task 3: Markdown-parser reference

Instruction doc for extracting frontmatter, headings, references, and special tags from each markdown file.

**Files:**
- Create: `.claude/skills/skill-visualizer/references/markdown-parser.md`

**Interfaces:**
- Consumes: file list from Task 2 (only `type: markdown` entries).
- Produces: per-file parsed record with fields `frontmatter` (object), `headings` (array of `{level,text,line}`), `references` (array of relative paths), `specialTags` (array of tag strings). These feed Task 4 (references) and Task 6 (content index / workflow).

- [ ] **Step 1: Write the reference file**

Create `.claude/skills/skill-visualizer/references/markdown-parser.md`:

```markdown
# Markdown 解析规则

对每个 `type: markdown` 文件用 `Read` 读取全文，按下列规则解析。

## 1. Frontmatter
文件开头 `---` 与下一个 `---` 之间的 YAML，解析为键值对。
无 frontmatter 或格式错误 → 记警告、`frontmatter` 记为空对象，继续处理正文。

## 2. 标题（headings）
逐行匹配 `^(#{1,6})\s+(.+?)\s*#*$`：
- `level` = `#` 个数
- `text` = 标题文本（去尾部 `#`）
- `line` = 行号（1 起）
代码块（``` 围栏）内的 `#` 行不算标题。

## 3. 引用（references）
在正文中匹配指向本 skill 内其它文件的相对路径，形式包括：
- Markdown 链接 `[..](path)`
- 行内代码/裸路径中的 `dir/name.ext`（如 `references/analysis.md`、`scripts/x.py`、`../y.md`）
只保留能在 Task 2 文件列表中找到对应文件的路径；去重。

## 4. 特殊标记（specialTags）
匹配自定义 XML 式标记的**标签名**：`<TAG>`、`</TAG>`、`<TAG/>`。
收集去重后的标签名（如 `HARD-GATE`、`invoke`）。忽略标准 HTML 标签名（`a,b,i,p,br,ul,li,code,pre,div,span,img,table,tr,td,th`）。

## 输出
每个 markdown 文件一条记录：`{ path, frontmatter, headings[], references[], specialTags[] }`。
```

- [ ] **Step 2: Verify parser rules cover all four extractions**

Run: `node -e "const s=require('fs').readFileSync('.claude/skills/skill-visualizer/references/markdown-parser.md','utf8'); for(const k of ['Frontmatter','headings','references','specialTags','HARD-GATE']) if(!s.includes(k)) throw new Error('missing '+k); console.log('OK parser ref')"`
Expected: `OK parser ref`

- [ ] **Step 3: Commit**

```bash
git add .claude/skills/skill-visualizer/references/markdown-parser.md
git commit -m "docs(skill-visualizer): add markdown-parser reference"
```

---

### Task 4: Workflow-extractor + reference-builder reference

One instruction doc covering both the workflow-step extraction and the reference-tree construction (both consume Task 3 output; folded together because neither carries an independently-shippable artifact and they share the same input).

**Files:**
- Create: `.claude/skills/skill-visualizer/references/workflow-and-refs.md`

**Interfaces:**
- Consumes: parsed records from Task 3.
- Produces: (a) `workflow` array of `{step,text,source,pattern}` + `flowDiagram` string; (b) reference `tree` rooted at `skill.md` + `circularRefs` array. Consumed by Task 6.

- [ ] **Step 1: Write the reference file**

Create `.claude/skills/skill-visualizer/references/workflow-and-refs.md`:

```markdown
# 工作流提取 + 引用树构建

## A. 工作流提取（workflow）
主要针对 `skill.md`，必要时并入其它 md。按出现顺序识别步骤：

识别模式（命中任一即为一个候选步骤，记录其行号作为 source）：
1. 带圈数字：①②③④⑤⑥⑦⑧⑨⑩
2. 序号词：`步骤 N`、`Step N`（N 为数字）
3. 标题序号：`## N. xxx` / `### N. xxx`
4. 标题关键词行：`前置`、`执行流程`、`工作流`、`主流程`、`Process`

对每个候选，`text` 取该行去掉序号标记后的简短描述（超过 40 字截断加 …）。
按文档出现顺序编号 `step`（1 起），`pattern` 记命中的原始标记（如 `①`、`步骤2`）。
`flowDiagram` = 各步 `pattern`（或序号）用 ` → ` 连接。
若无任何命中：`workflow` 为空数组，`flowDiagram` 为空串（Task 6 显示「未识别到显式工作流」）。

## B. 引用树构建（tree + circularRefs）
以 `skill.md` 为根，用 Task 3 的 `references` 递归展开：
- 每个节点：`{ file, references: [子节点…] }`。
- 记录访问路径栈；若某文件已在当前路径栈中 → 不再展开，记入 `circularRefs`（记完整环路径），该处标记为循环引用。
- 未被任何文件引用的「孤立文件」不进树，但 Task 6 文件树里仍会出现。

## 输出
`{ workflow[], flowDiagram, tree, circularRefs[] }`。
```

- [ ] **Step 2: Verify both halves are documented**

Run: `node -e "const s=require('fs').readFileSync('.claude/skills/skill-visualizer/references/workflow-and-refs.md','utf8'); for(const k of ['workflow','flowDiagram','circularRefs','①','步骤','skill.md']) if(!s.includes(k)) throw new Error('missing '+k); console.log('OK workflow+refs ref')"`
Expected: `OK workflow+refs ref`

- [ ] **Step 3: Commit**

```bash
git add .claude/skills/skill-visualizer/references/workflow-and-refs.md
git commit -m "docs(skill-visualizer): add workflow+references reference"
```

---

### Task 5: HTML-generator reference (fragment builders + substitution)

Instruction doc telling Claude how to turn the parsed data into the four HTML fragments and substitute them + scalar tokens into the template.

**Files:**
- Create: `.claude/skills/skill-visualizer/references/html-generator.md`

**Interfaces:**
- Consumes: Task 2 tree, Task 3 records, Task 4 workflow/refs.
- Produces: the exact HTML fragment shapes each `{{*_HTML}}` token expects, plus the escaping and substitution procedure. This is the contract Task 1's CSS classes rely on (`type-*`, `ref-link`, `circular`, `file-block`, `h1/h2/h3`, `step`, `num`, `src`, `flow`, and `data-filterable`).

- [ ] **Step 1: Write the reference file**

Create `.claude/skills/skill-visualizer/references/html-generator.md`:

```markdown
# HTML 片段生成与替换

## 通用规则
- 所有注入文本先做 HTML 转义：`& < > " '` → 实体。
- 需要过滤的行/块加 `data-filterable="<可搜索文本>"`（文件树项、内容索引项）。

## 1. FILE_TREE_HTML
按目录树输出嵌套 `<ul>`；目录用 `<details open><summary>📁 名称</summary>…</details>`。
文件项：`<li data-filterable="相对路径"><span class="type-<type>">图标 名称</span><span class="size">12.3 KB</span></li>`
图标：markdown `📄`、python `🐍`、json `🗄️`、file `📎`；主文件名后加 `⭐`。

## 2. REFERENCE_TREE_HTML
按 Task 4 的 `tree` 递归输出嵌套 `<ul>`；每项：
`<li><a class="ref-link" href="#file-<slug>">名称</a></li>`（slug = 路径去特殊字符）。
循环引用项加 `<span class="circular">↺ 循环</span>` 并停止展开。
`circularRefs` 非空时，在本区块顶部加一行红色汇总。

## 3. CONTENT_INDEX_HTML
每个 markdown 文件一个块：
`<div class="file-block" id="file-<slug>" data-filterable="路径 标题们">`
 `<h3>📄 路径</h3>` 后跟各标题 `<div class="h<level>">文本</div>`（level 取 1..3，>3 归 3）。
无标题的文件显示 `<div class="h3">（无标题）</div>`。

## 4. WORKFLOW_HTML
每步：`<div class="step"><span class="num">N</span>文本 <span class="src">来源 pattern</span></div>`
末尾流程图：`<div class="flow">flowDiagram</div>`。
workflow 为空 → 输出 `<p>未识别到显式工作流</p>`。

## 5. 替换
读取 `templates/structure-template.html`，把 10 个 `{{TOKEN}}` 全部替换为对应内容/片段：
标量 token（NAME/DESCRIPTION/VERSION/DEFAULT_THEME/GENERATED_AT/FILE_COUNT）+ 4 个片段 token。
DEFAULT_THEME 用 `--theme` 参数（默认 `light`）。GENERATED_AT 用当前时间 `YYYY-MM-DD HH:MM`。
替换后**确认无残留 `{{`**，再用 `Write` 写到输出路径。
```

- [ ] **Step 2: Verify generator ref matches template classes**

Run: `node -e "const g=require('fs').readFileSync('.claude/skills/skill-visualizer/references/html-generator.md','utf8'); const t=require('fs').readFileSync('.claude/skills/skill-visualizer/templates/structure-template.html','utf8'); for(const c of ['data-filterable','ref-link','circular','file-block','class=\"flow\"'.replace('class=\"','').replace('\"',''),'step']) if(!g.includes(c)) throw new Error('gen missing '+c); for(const tok of ['{{FILE_TREE_HTML}}','{{WORKFLOW_HTML}}']) if(!t.includes(tok)) throw new Error('tpl missing '+tok); console.log('OK generator ref aligns with template')"`
Expected: `OK generator ref aligns with template`

- [ ] **Step 3: Commit**

```bash
git add .claude/skills/skill-visualizer/references/html-generator.md
git commit -m "docs(skill-visualizer): add html-generator reference"
```

---

### Task 6: skill.md orchestrator (entry, params, flow)

The main skill file: frontmatter, triggers, parameter parsing, and the ordered flow that ties Tasks 2-5 together and writes the output.

**Files:**
- Create: `.claude/skills/skill-visualizer/skill.md`

**Interfaces:**
- Consumes: all four reference files (Tasks 2-5) + template (Task 1).
- Produces: the invokable skill. Defines params `<skill-path>`, `--output/-o`, `--theme/-t`, `--open`; the 8-step flow; error handling.

- [ ] **Step 1: Write skill.md frontmatter and overview**

Create `.claude/skills/skill-visualizer/skill.md`:

```markdown
---
name: skill-visualizer
description: 把指定 skill 的结构可视化为单个纯静态 HTML 文件——扫描文件树、解析引用关系、提取内容索引与工作流步骤，产出可离线打开、可分享的现代彩色页面（支持浅色/深色主题）。触发场景：用户想「看看某个 skill 的结构」「把 xxx skill 生成一张结构图/HTML」「可视化这个 skill」「给这个 skill 出个文档页」等。
license: MIT
metadata:
  author: skwu3
  version: "1.0"
  status: active
---

把一个 skill 的结构渲染成单个静态 HTML：文件树 + 引用关系 + 内容索引 + 工作流。零依赖，只用 Read/Glob/Write。
```

- [ ] **Step 2: Append params and flow**

Append to `skill.md`:

```markdown
## 参数

`/skill-visualizer <skill-path> [-o 输出路径] [-t light|dark] [--open]`

- `<skill-path>`（必需）：相对/绝对路径，或简写名（在 `.claude/skills/` 下找同名目录）。
- `--output, -o`：输出 HTML 路径，默认 `<skill-path>/structure.html`。
- `--theme, -t`：默认主题 `light`（默认）或 `dark`。
- `--open`：生成后在浏览器打开（Windows 用 `cmd /c start "" "<path>"`）。

## 流程（依序执行，每步先读对应 reference）

1. **解析参数 + 定位 skill**：确定 skill 根目录；若简写名，解析为 `.claude/skills/<name>`。
2. **校验**：目录不存在 → 报错停止；无 `skill.md` → 警告后继续。输出目录不存在则创建。
3. **扫描文件** → 见 `references/file-scanner.md`。
4. **解析 markdown** → 见 `references/markdown-parser.md`。
5. **提取工作流 + 构建引用树** → 见 `references/workflow-and-refs.md`。
6. **生成片段 + 替换模板 + 写文件** → 见 `references/html-generator.md`。
7. **确认无残留 `{{`**，写到输出路径。
8. **反馈**：打印 skill 名、扫描文件数、输出路径；带 `--open` 则打开。

## 错误处理
- skill-path 不存在 → 报错并给出提示（检查路径或用简写名）。
- 无 skill.md → 警告「可能不是有效 skill 目录」，仍继续。
- frontmatter 格式错误 → 跳过 frontmatter，继续。
- 文件无法读取 → 标「无法读取」，继续。
- 检测到循环引用 → 在引用关系区块红色标注。

## 硬规则
- 输出必须是单文件、全内联、无外部/CDN 引用、可离线打开。
- 不猜测：无法读取或解析失败的内容如实标注，不编造。
- 覆盖已存在输出文件前打印提示。
```

- [ ] **Step 3: Verify skill.md has valid frontmatter and all flow references**

Run: `node -e "const s=require('fs').readFileSync('.claude/skills/skill-visualizer/skill.md','utf8'); if(!/^---[\s\S]*name: skill-visualizer[\s\S]*---/.test(s)) throw new Error('bad frontmatter'); for(const r of ['file-scanner.md','markdown-parser.md','workflow-and-refs.md','html-generator.md','--output','--theme','--open']) if(!s.includes(r)) throw new Error('missing '+r); console.log('OK skill.md')"`
Expected: `OK skill.md`

- [ ] **Step 4: Reload skills and confirm registration**

Run (in the Claude Code session): `/reload-skills`
Expected: skill count increases by 1; `skill-visualizer` appears in the available-skills list with its Chinese description.

- [ ] **Step 5: Commit**

```bash
git add .claude/skills/skill-visualizer/skill.md
git commit -m "feat(skill-visualizer): add skill.md orchestrator with params and flow"
```

---

### Task 7: End-to-end verification against tpd-log-analysis

Run the skill on the repo's real, multi-directory `tpd-log-analysis` skill and verify the generated HTML in a browser.

**Files:**
- Create (transient, git-ignored): `.claude/skills/tpd-log-analysis/structure.html` (verification output — do NOT commit)

**Interfaces:**
- Consumes: the complete skill from Tasks 1-6.
- Produces: nothing permanent; a verification pass.

- [ ] **Step 1: Invoke the skill on the sample**

In the session: `/skill-visualizer tpd-log-analysis -o D:\test_log_skill\tmp\tpd-structure.html`
Expected: success message reporting skill name `tpd-log-analysis` and a file count matching `git ls-files` under that skill plus untracked scripts (roughly 20+ files).

- [ ] **Step 2: Confirm no unsubstituted tokens remain**

Run: `node -e "const s=require('fs').readFileSync('D:/test_log_skill/tmp/tpd-structure.html','utf8'); if(s.includes('{{')) throw new Error('unsubstituted token found'); if(/<script src|<link[^>]*href=.https?:/.test(s)) throw new Error('external resource'); console.log('OK: self-contained, all tokens filled')"`
Expected: `OK: self-contained, all tokens filled`

- [ ] **Step 3: Verify structure in a browser (manual)**

Open `D:\test_log_skill\tmp\tpd-structure.html`. Confirm all five spec checks:
1. **文件树** tab lists `skill.md ⭐`, `references/`, `retrievers/`, `scripts/` with `.py` files in code-red; sizes shown; folders collapse/expand.
2. **引用关系** tab shows a tree rooted at `skill.md` linking to referenced files (e.g. `references/analysis.md`, `retrievers/baize_retriever.md`).
3. **内容** tab lists per-file headings; the search box filters files/headings.
4. **工作流** tab shows the 7-step main flow (`①…⑦` or `步骤` matches) with a `→`-joined flow diagram.
5. **主题切换** flips light/dark; **tab 切换** works.

- [ ] **Step 4: Verify edge case — minimal skill**

Create a throwaway `D:\test_log_skill\tmp\mini-skill\skill.md` containing only frontmatter + one line, then run `/skill-visualizer D:\test_log_skill\tmp\mini-skill`. Open the output: expect file tree with a single file, empty/placeholder reference tree, workflow shows `未识别到显式工作流`, no crash.

- [ ] **Step 5: Clean up transient outputs**

Run: `rm -rf D:/test_log_skill/tmp`
Confirm no verification artifacts were committed: `git status --short` should show only the intended skill files.

- [ ] **Step 6: Final commit (if any doc tweaks were needed during verification)**

If Steps 1-4 surfaced fixes, apply them to the relevant reference/template and commit:

```bash
git add .claude/skills/skill-visualizer
git commit -m "fix(skill-visualizer): address issues found in e2e verification"
```

If no fixes were needed, skip this step.

---

## Self-Review

**Spec coverage:**
- Two scenarios (调试/展示) → served by the single HTML output (Task 1 + Task 7 checks). ✓
- Full display (tree/refs/content/workflow) → Tasks 1 (sections), 5 (fragments), 6 (flow). ✓
- Single-skill analysis, user-specifiable output → Task 6 params. ✓
- Single static file, offline → Global Constraints + Task 1 + Task 7 Step 2. ✓
- Collapsible reference tree → Task 1 CSS/`details` + Task 5 §2. ✓
- Workflow via ①②③/steps + headings, no DOT render → Task 4. ✓
- Smart file filtering → Task 2. ✓
- Modern color, light/dark → Task 1 palette. ✓
- Embedded logic, zero deps → Global Constraints; verification uses optional `node`/browser only. ✓
- Error handling + edge cases → Task 6 + Task 7 Step 4. ✓

**Placeholder scan:** No TBD/TODO; every code/doc step shows full content. ✓

**Type consistency:** Token names identical across Contract, Task 1 template, and Task 5 generator (`FILE_TREE_HTML`, `REFERENCE_TREE_HTML`, `CONTENT_INDEX_HTML`, `WORKFLOW_HTML`, scalars). CSS class names in Task 1 (`type-*`, `ref-link`, `circular`, `file-block`, `h1/h2/h3`, `step`, `num`, `src`, `flow`, `data-filterable`) all referenced by Task 5. Data field names (`path`, `type`, `size`, `isMain`, `frontmatter`, `headings`, `references`, `specialTags`, `workflow`, `flowDiagram`, `tree`, `circularRefs`) consistent across Tasks 2-5. ✓

Note: the `node -e` verification commands are convenience checks; if Node is unavailable in the environment, each task's alternative is to Read the file and confirm the listed strings/tokens are present — the deliverables themselves have zero runtime dependencies per Global Constraints.
