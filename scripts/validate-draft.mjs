import { readDraft, validateDraft } from "../core/draft-parser.mjs";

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
if (!draftPath) {
  console.error("草稿校验失败：请提供 --draft 或 --草稿");
  process.exit(1);
}
try {
  const draft = await readDraft(draftPath);
  const issues = validateDraft(draft);
  const errors = [...issues.errors];
  const warnings = [...issues.warnings];
  if (!draft.theme) warnings.push("未填写主题，将使用注册表默认主题");
  if (!draft.项目信息.项目名称) warnings.push("缺少项目名称");
  if (!draft.项目信息.汇报对象) warnings.push("缺少汇报对象");
  if (!draft.项目信息.汇报目的) warnings.push("缺少汇报目的");
  if (!draft.项目信息.一句话沟通任务) warnings.push("缺少一句话沟通任务");
  const payload = { 草稿: draftPath, 主题: draft.theme || "注册表默认主题", 章节数: draft.chapters.length, 页面数: draft.pages.length, 警告: warnings, 错误: errors };
  console.log(JSON.stringify(payload, null, 2));
  if (errors.length && !cli["允许草稿"] && !cli.allowDraft) process.exitCode = 1;
} catch (error) {
  console.error(`草稿校验失败：${error.message}`);
  process.exitCode = 1;
}
