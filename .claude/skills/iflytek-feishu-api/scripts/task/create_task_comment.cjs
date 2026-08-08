/**
 * create_task_comment.cjs — 创建任务评论
 * ENV: INPUT_JSON (必需, JSON文件路径, 包含 content, resource_type, resource_id)
 *
 * SDK: client.task.v2.comment.create
 */
const { createClient, readJsonInput, writeOutput } = require('../lib/client.cjs');
const client = createClient();

async function main() {
  const input = readJsonInput();
  const res = await client.task.v2.comment.create({
    data: input,
  });
  writeOutput(res?.data);
}
main().catch(err => { const { writeError } = require('../lib/client.cjs'); writeError(err); });
