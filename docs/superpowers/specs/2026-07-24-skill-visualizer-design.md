# Skill Visualizer 设计文档

**日期**: 2026-07-24
**作者**: skwu3
**状态**: 已批准设计，待编写实现计划

## 概述

创建一个名为 `skill-visualizer` 的 skill，用于将指定 skill 的结构可视化为单个纯静态 HTML 文件。同时服务两个场景：

- **开发调试**：帮助 skill 作者快速理解 skill 的组织结构（文件树、引用关系、工作流步骤）
- **文档展示**：生成可分享的文档页面，向他人介绍 skill 的功能和架构

## 需求确认

| 维度 | 决策 |
|------|------|
| 使用场景 | 开发调试 + 文档展示 |
| 展示内容 | 全面展示（文件树 + 引用关系 + 内容索引 + 工作流） |
| 使用方式 | 单个 skill 分析（每次指定一个 skill 路径） |
| 输出形式 | 单个纯静态 HTML 文件（无需服务器、离线可用） |
| 引用关系可视化 | 可折叠树形图（HTML details/summary + CSS） |
| 工作流识别 | 识别常见文本模式（①②③、步骤 N）+ 提取标题结构（不渲染 DOT 图） |
| 输出位置 | 用户可指定，默认为 skill 目录内 |
| 文件扫描 | 智能过滤（扫描所有文件，自动排除临时文件） |
| 样式风格 | 现代彩色（颜色编码信息类型，支持浅色/深色主题） |
| 实现方式 | Skill 内嵌逻辑（零依赖，使用 Claude Code 工具） |

## 整体架构

### Skill 结构

```
.claude/skills/skill-visualizer/
├── skill.md                    # 主文件，定义 skill 入口和核心逻辑
├── references/
│   ├── file-scanner.md         # 文件扫描逻辑参考
│   ├── markdown-parser.md      # Markdown 解析规则
│   ├── html-generator.md       # HTML 生成规则
│   └── workflow-extractor.md   # 工作流提取规则
└── templates/
    └── html-template.md        # HTML 模板结构说明
```

### 执行流程

```
用户调用 /skill-visualizer <skill-path> [--output <path>]
    ↓
1. 验证输入路径（检查 skill.md 是否存在）
    ↓
2. 扫描文件树（Glob + 智能过滤）
    ↓
3. 解析 markdown 文件（Read + frontmatter 提取 + 内容分析）
    ↓
4. 提取引用关系（解析 markdown 中的相对路径引用）
    ↓
5. 提取工作流步骤（正则匹配 ①②③、标题结构）
    ↓
6. 生成 HTML（拼接模板 + 数据）
    ↓
7. 写入输出文件（Write）
    ↓
8. 返回成功消息和文件路径
```

## 核心组件

### 组件 1：文件扫描器（File Scanner）

**职责**：使用 `Glob` 递归扫描 skill 目录，智能过滤临时文件。

**过滤规则**：
- Python: `__pycache__/`, `*.pyc`, `*.pyo`, `*.pyd`, `.pytest_cache/`
- Node.js: `node_modules/`, `package-lock.json`
- 编辑器: `.vscode/`, `.idea/`, `*.swp`, `*~`
- 系统: `.DS_Store`, `Thumbs.db`
- 临时文件: `*.tmp`, `*.temp`, `*.log`

**输出结构**：
```javascript
{
  "files": [
    { "path": "skill.md", "type": "markdown", "size": 12345, "isMain": true },
    { "path": "references/analysis.md", "type": "markdown", "size": 2345 },
    { "path": "scripts/baize_query.py", "type": "python", "size": 1234 }
  ],
  "tree": { "name": "skill-name", "children": [] }
}
```

### 组件 2：Markdown 解析器（Markdown Parser）

**职责**：读取 markdown 文件，解析 frontmatter、标题结构、引用和特殊标记。

**解析规则**：
1. Frontmatter：匹配 `---...---` 之间的内容，解析为键值对
2. 标题：正则 `^#{1,6}\s+(.+)$`，提取层级和文本
3. 引用：匹配相对路径（如 `references/xxx.md`、`../xxx.md`）
4. 特殊标记：`<TAG>...</TAG>` 或 `<TAG/>` 格式

**输出结构**：
```javascript
{
  "path": "skill.md",
  "frontmatter": { "name": "skill-name", "description": "...", "version": "1.0" },
  "headings": [
    { "level": 1, "text": "Skill Title", "line": 10 },
    { "level": 2, "text": "Step 1", "line": 20 }
  ],
  "references": ["references/analysis.md", "retrievers/baize_retriever.md"],
  "specialTags": ["<HARD-GATE>", "<invoke>"]
}
```

### 组件 3：工作流提取器（Workflow Extractor）

**职责**：识别常见工作流模式，从标题结构推断流程。

**识别模式**：
1. 带圈数字：①②③④⑤⑥⑦⑧⑨⑩
2. 带序号：步骤 1、步骤 2、Step 1、Step 2
3. 标题序号：`## 1. xxx`、`## 2. xxx`
4. 流程箭头：→、-->、=>
5. 标题关键词：`## 前置`、`## 执行流程`、`## 工作流`、`## Process`

**输出结构**：
```javascript
{
  "workflow": [
    { "step": 1, "text": "验证输入路径", "source": "skill.md:45", "pattern": "①" },
    { "step": 2, "text": "扫描文件树", "source": "skill.md:52", "pattern": "②" }
  ],
  "flowDiagram": "① → ② → ③ → ④"
}
```

### 组件 4：引用关系构建器（Reference Builder）

**职责**：构建文件间的引用关系树，检测循环引用。

**构建逻辑**：
1. 从 `skill.md` 作为根节点开始
2. 递归遍历每个文件引用的其他文件
3. 检测循环引用
4. 构建层级树结构

**输出结构**：
```javascript
{
  "tree": {
    "file": "skill.md",
    "references": [
      { "file": "references/analysis.md", "references": [] },
      { "file": "retrievers/baize_retriever.md",
        "references": [ { "file": "references/session-auth.md", "references": [] } ] }
    ]
  },
  "circularRefs": []
}
```

### 组件 5：HTML 生成器（HTML Generator）

**职责**：将所有解析数据组装成单个 HTML 文件，内联 CSS 和 JS。

**HTML 结构**：header（skill 信息 + 主题切换）+ nav（4 个标签页）+ main（4 个内容区）+ footer（统计信息）+ 内联 script。

**交互功能**：
- 标签页切换
- 树形结构折叠/展开（details/summary）
- 浅色/深色主题切换（CSS 变量）
- 简单搜索过滤

## 参数设计

**调用方式**：`/skill-visualizer <skill-path> [options]`

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `<skill-path>` | 必需。相对/绝对路径，或简写名（自动查找 `.claude/skills/` 下同名目录） | — |
| `--output, -o` | 输出 HTML 文件路径 | `<skill-path>/structure.html` |
| `--theme, -t` | 默认主题 `light` / `dark` | `light` |
| `--open` | 生成后自动在浏览器中打开 | 关闭 |

**使用示例**：
```bash
/skill-visualizer tpd-log-analysis
/skill-visualizer tpd-log-analysis --output D:\docs\tpd-analysis.html
/skill-visualizer tpd-log-analysis --open
/skill-visualizer .claude/skills/my-skill -o ./docs/my-skill.html -t dark --open
```

## 错误处理

**输入验证**：
- skill-path 不存在 → 错误提示：找不到指定的 skill 目录
- skill-path 下没有 skill.md → 警告：这可能不是有效的 skill 目录
- 输出路径的目录不存在 → 自动创建目录
- 输出文件已存在 → 直接覆盖并提示

**解析错误**：
- Frontmatter 格式错误 → 记录警告，跳过 frontmatter
- 无法读取某个文件 → 记录警告，标记为"无法读取"
- 检测到循环引用 → 在 HTML 中标注循环引用路径

**边界情况**：
- 空 skill 目录（只有 skill.md）→ 正常生成，标注"无其他文件"
- 超大 skill（文件数 > 1000）→ 限制扫描深度或文件数量
- 二进制文件 → 只显示文件名和大小
- 符号链接 → 跟随但防止无限循环

## 样式规范

### 颜色方案

**浅色主题**：背景 `#ffffff` / `#f5f7fa`，文本 `#1a202c`，信息色：文件蓝 `#3b82f6`、引用紫 `#8b5cf6`、工作流绿 `#10b981`、Markdown 橙 `#f59e0b`、代码红 `#ef4444`。

**深色主题**：背景 `#1a202c` / `#2d3748`，文本 `#f7fafc`，信息色调亮版本。

### 布局

```
+--------------------------------------------------+
| Header: Skill 名称、版本、描述  [☀️/🌙 主题切换]     |
+--------------------------------------------------+
| Nav: [📁 文件树] [🔗 引用关系] [📑 内容] [⚙️ 工作流]  |
+--------------------------------------------------+
|  Main Content Area（根据标签页显示不同内容）        |
+--------------------------------------------------+
| Footer: 生成时间、统计信息                          |
+--------------------------------------------------+
```

### 组件展示样式

- **文件树**：目录/文件用不同图标，文件类型用颜色标注，大小右对齐，可折叠
- **引用关系树**：Unicode 线条字符（├─└─│），可点击跳转，循环引用红色标注
- **工作流**：每步用卡片展示，颜色渐变表示顺序，标注来源位置
- **内容索引**：每文件一区块，标题按层级缩进，可搜索过滤

## 测试策略

1. **正常 skill**：用 `tpd-log-analysis`（多目录、多文件、含 Python 脚本）验证完整功能
2. **最小 skill**：只有 `skill.md` 的 skill，验证空目录处理
3. **边界情况**：含循环引用、frontmatter 格式错误的文件
4. **输出验证**：生成的 HTML 用浏览器打开，验证 4 个标签页、主题切换、折叠、搜索均正常
5. **参数验证**：测试各参数组合（默认路径、自定义路径、主题、--open）

## 后续步骤

调用 writing-plans skill 创建详细的实现计划。
