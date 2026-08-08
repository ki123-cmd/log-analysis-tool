/**
 * translate_text.cjs — 文本翻译
 * ENV: INPUT_JSON (必需, {source_language, text, target_language, glossary?})
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.translation.v1.text.translate({ data: input });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
