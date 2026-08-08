/**
 * check_status.cjs — 只读检查配置与用户 token 态势（不调 API、不改文件、不 OAuth）
 *
 * 用途：Agent 批量调用业务脚本前快速判断，减少盲目重试；人类排障时一眼看清根目录、scope 以及默认认证配置建议。
 *
 * ENV:
 *   QUIET_HUMAN — 1 时除 JSON 外仅打印一行摘要（默认 stdout 为 JSON）
 */
const { collectAuthDiagnostics, writeOutput } = require('../lib/client.cjs');

function main() {
  const d = collectAuthDiagnostics();
  if (process.env.QUIET_HUMAN === '1') {
    const line = d.ok
      ? `[i讯飞] 检查通过 skill_root=${d.skill_root}`
      : `[i讯飞] 检查未通过: ${(d.blocking_issues && d.blocking_issues[0]) || '见 JSON'}`;
    console.error(line);
  }
  writeOutput(d);
  process.exit(d.ok ? 0 : 1);
}

main();
