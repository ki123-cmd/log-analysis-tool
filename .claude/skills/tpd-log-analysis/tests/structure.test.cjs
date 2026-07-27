"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const skillRoot = path.resolve(__dirname, "..");
const projectRoot = path.resolve(skillRoot, "..", "..", "..");

function markdownFiles(directory) {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...markdownFiles(fullPath));
    else if (entry.name.endsWith(".md")) files.push(fullPath);
  }
  return files;
}

test("skill entry has exact standard casing and concise frontmatter", () => {
  const names = fs.readdirSync(skillRoot);
  assert.ok(names.includes("SKILL.md"));
  assert.ok(!names.includes("skill.md"));
  const content = fs.readFileSync(path.join(skillRoot, "SKILL.md"), "utf8");
  const frontmatter = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(frontmatter);
  const keys = frontmatter[1]
    .split(/\r?\n/)
    .filter((line) => /^[A-Za-z0-9_-]+:/.test(line))
    .map((line) => line.split(":", 1)[0]);
  assert.deepEqual(keys, ["name", "description"]);
  assert.ok(content.split(/\r?\n/).length < 500);
});

test("all referenced local skill resources exist", () => {
  const pattern =
    /(?:\$\{CLAUDE_SKILL_DIR\}\/)?((?:references|retrievers|scripts|utilities)\/[A-Za-z0-9_.\/-]+)/g;
  const missing = [];
  for (const file of markdownFiles(skillRoot)) {
    const content = fs.readFileSync(file, "utf8");
    for (const match of content.matchAll(pattern)) {
      const relative = match[1].replace(/[.,;:]+$/, "");
      if (!fs.existsSync(path.join(skillRoot, relative))) {
        missing.push(`${path.relative(skillRoot, file)} -> ${relative}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});

test("stale production paths and auxiliary README files are absent", () => {
  const forbidden = [
    "mock_retriever",
    "cls_retriever",
    "cls_playwright_retriever",
    "ConvertTimestampToTimeString",
    "tpd.example.com",
    "scripts/tpd_extract.py",
    "scripts/baize_query.py",
    "--emit",
  ];
  const combined = markdownFiles(skillRoot)
    .map((file) => fs.readFileSync(file, "utf8"))
    .join("\n");
  for (const value of forbidden) assert.ok(!combined.includes(value), value);

  const readmes = [];
  const walk = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if ([".pytest_cache", "__pycache__", "node_modules"].includes(entry.name)) {
        continue;
      }
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(fullPath);
      else if (entry.name.toLowerCase() === "readme.md") readmes.push(fullPath);
    }
  };
  walk(skillRoot);
  assert.deepEqual(readmes, []);
  assert.ok(!fs.existsSync(path.join(projectRoot, "requirements.txt")));
});

test("project MCP package is pinned", () => {
  const config = JSON.parse(
    fs.readFileSync(path.join(projectRoot, ".mcp.json"), "utf8"),
  );
  const args = config.mcpServers.playwright.args;
  assert.ok(args.includes("@playwright/mcp@0.0.78"));
  assert.ok(!args.some((value) => value.includes("@latest")));
  const initIndex = args.indexOf("--init-script");
  assert.ok(initIndex >= 0);
  assert.equal(
    args[initIndex + 1],
    ".claude/skills/tpd-log-analysis/scripts/browser-evaluate.cjs",
  );
});

test("TPD trace query restriction has one canonical source", () => {
  const owners = markdownFiles(skillRoot).filter((file) => {
    const content = fs.readFileSync(file, "utf8");
    return /只查询白泽 `traceID` 字段/.test(content);
  });
  assert.deepEqual(
    owners.map((file) => path.relative(skillRoot, file)),
    [path.join("references", "log-retrieval.md")],
  );
  const content = fs.readFileSync(owners[0], "utf8");
  assert.match(content, /不改投用户ID、SN、requestId/);
});
