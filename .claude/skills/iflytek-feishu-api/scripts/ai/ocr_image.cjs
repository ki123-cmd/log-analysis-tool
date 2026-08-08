/**
 * ocr_image.cjs — 图片文字识别 (OCR)
 * ENV: INPUT_JSON (必需, {image:base64})
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.optical_char_recognition.v1.image.basicRecognize({ data: input });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
