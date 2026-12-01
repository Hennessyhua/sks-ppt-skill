import fs from "node:fs/promises";
import path from "node:path";
import { readDraft, validateDraft } from "../core/draft-parser.mjs";
import { loadTheme, resolveThemeName } from "../core/theme-loader.mjs";
import { loadArtifactRuntime, importThemeTemplate } from "../core/template-importer.mjs";
import { composeDeck } from "../core/slide-composer.mjs";
import { exportQaArtifacts } from "../core/qa-exporter.mjs";

function args(argv) {
  const result = {};
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i].replace(/^--/, "");
    const value = argv[i + 1];
    result[key] = value && !value.startsWith("--") ? value : true;
    if (result[key] !== true) i += 1;
  }
  return result;
}

const cli = args(process.argv.slice(2));
const draftPath = cli.draft || cli.草稿;
const outputPath = cli.output || cli.输出;
const workspace = cli.workspace || cli.工作区 || path.join(path.dirname(outputPath || process.cwd()), ".ma-ppt-workspace");
if (!draftPath || !outputPath) {
  console.error("生成失败：请提供 --draft/--草稿 和 --output/--输出");
  process.exit(1);
}

try {
  const draft = await readDraft(draftPath);
  const themeName = resolveThemeName({ explicitTheme: cli.theme || cli.主题 || "", draftTheme: draft.theme });
  const theme = await loadTheme(themeName);
  const issues = validateDraft(draft);
  if (cli["仅校验"] || cli.validateOnly) {
    console.log(JSON.stringify({ 草稿: draftPath, 主题: theme.name, 警告: issues.warnings, 错误: issues.errors, 结果: issues.errors.length ? "校验失败" : "校验通过" }, null, 2));
    if (issues.errors.length) process.exitCode = 1;
    process.exit(issues.errors.length ? 1 : 0);
  }
  if (["sankeshu", "rang-jiaoyi-fasheng"].includes(theme.config?.主题编号)) {
    throw new Error("该主题的新模板应使用 Presentations 继承源页面制作；共用生成器的旧页面假设不适用。可用 --仅校验 校验草稿。");
  }
  if (issues.errors.length && !cli["允许草稿"] && !cli.allowDraft) throw new Error(`草稿校验失败：${issues.errors.join("；")}`);
  await fs.mkdir(path.dirname(path.resolve(outputPath)), { recursive: true });
  const runtime = await loadArtifactRuntime(workspace);
  const masterRuntime = await importThemeTemplate(theme, workspace);
  const masterInspection = await masterRuntime.presentation.inspect({ kind: "slide,textbox,shape,image,table,chart", max_chars: 100000 });
  await fs.writeFile(path.join(workspace, "主题母版检查.ndjson"), masterInspection.ndjson || "", "utf8");
  const presentation = composeDeck(runtime.Presentation, theme, draft, masterRuntime.presentation);
  const pptx = await runtime.PresentationFile.exportPptx(presentation);
  await pptx.save(path.resolve(outputPath));
  const qaDir = path.join(workspace, "qa");
  const qa = await exportQaArtifacts(presentation, qaDir);
  const report = { 输出: path.resolve(outputPath), 草稿: path.resolve(draftPath), 主题: theme.name, 生成方式: "导入主题母版后使用共用原生可编辑基座重建页面", 母版: theme.templatePath, 页数: qa.页数, 草稿警告: issues.warnings, QA目录: qaDir, 结果: "已生成" };
  await fs.writeFile(path.join(workspace, "生成报告.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  console.error(`PPT 生成失败：${error.stack || error.message}`);
  process.exitCode = 1;
}

