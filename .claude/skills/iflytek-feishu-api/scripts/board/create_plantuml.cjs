/**
 * create_plantuml.cjs — 在画板上用 PlantUML 代码生成图形节点
 * ENV: WHITEBOARD_ID (必需), IFLYTEK_AUTH_MODE (可选: tenant 默认 / user / auto)
 * STDIN JSON: { "plant_uml_code": "...", "style_type": 0, "syntax_type": 0, "diagram_type": 0 }
 *   - plant_uml_code: PlantUML 源码
 *   - style_type/syntax_type/diagram_type: 可选枚举（未传则使用平台默认）
 * 返回: { node_id }
 * SDK: client.board.v1.whiteboardNode.createPlantuml
 */
const { createClient, getCallOptionsForMode, readJsonInput, writeError, writeOutput } = require('../lib/client.cjs');
const client = createClient();
const userOpt = getCallOptionsForMode();

async function main() {
  const whiteboard_id = process.env.WHITEBOARD_ID;
  if (!whiteboard_id) { console.error('ERROR: WHITEBOARD_ID required'); process.exit(1); }
  const input = readJsonInput();
  if (!input.plant_uml_code) { console.error('ERROR: plant_uml_code required in JSON'); process.exit(1); }
  const data = { plant_uml_code: input.plant_uml_code };
  if (input.style_type !== undefined) data.style_type = input.style_type;
  if (input.syntax_type !== undefined) data.syntax_type = input.syntax_type;
  if (input.diagram_type !== undefined) data.diagram_type = input.diagram_type;
  const res = await client.board.v1.whiteboardNode.createPlantuml({
    path: { whiteboard_id },
    data,
  }, userOpt);
  writeOutput(res?.data);
}
main().catch(writeError);
