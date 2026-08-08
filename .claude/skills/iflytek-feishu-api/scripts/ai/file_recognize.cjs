/**
 * file_recognize.cjs — 语音识别（文件）
 * ENV: INPUT_JSON (必需, {speech:{speech:base64}})
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.speech_to_text.v1.speech.fileRecognize({ data: input });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
