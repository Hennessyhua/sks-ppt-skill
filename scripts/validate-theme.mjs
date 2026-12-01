import fs from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { pathToFileURL } from "node:url";
import { loadTheme } from "../core/theme-loader.mjs";

const execFileAsync = promisify(execFile);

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
const requested = cli.theme || cli.主题 || "";
try {
  const theme = await loadTheme(requested);
  const errors = [];
  const config = theme.config;
  if (!config["版心"]?.左 || !config["版心"]?.右) errors.push("缺少版心左右边界");
  if (!config["字体"]?.["主标题"] || !config["字体"]?.["正文"]) errors.push("缺少字体层级");
  if ((config["颜色"]?.["图表顺序"] || []).length < 2) errors.push("图表颜色顺序少于 2 个颜色");
  for (const role of ["封面", "目录", "章节分页", "正文"]) if (!theme.frameMap["页面映射"]?.[role]) errors.push(`缺少页面映射：${role}`);
  const { createHash } = await import("node:crypto");
  const actualHash = createHash("sha256").update(await fs.readFile(theme.templatePath)).digest("hex");
  if (actualHash !== theme.frameMap["母版检查"]?.SHA256) errors.push("模板与主题映射记录的 SHA-256 不一致");
  const zip = await execFileAsync("unzip", ["-l", theme.templatePath]);
  const slideCount = (zip.stdout.match(/ppt\/slides\/slide\d+\.xml/g) || []).length;
  const masterCount = (zip.stdout.match(/ppt\/slideMasters\/slideMaster\d+\.xml/g) || []).length;
  const layoutCount = (zip.stdout.match(/ppt\/slideLayouts\/slideLayout\d+\.xml/g) || []).length;
  const expectedSlideCount = Number(theme.frameMap["母版检查"]?.["预期页数"]);
  const expectedMasterCount = Number(theme.frameMap["母版检查"]?.["预期母版数"]);
  const expectedLayoutCount = Number(theme.frameMap["母版检查"]?.["预期版式数"]);
  if (Number.isFinite(expectedSlideCount) && expectedSlideCount > 0 && slideCount !== expectedSlideCount) {
    errors.push(`母版页数应为 ${expectedSlideCount}，实际为 ${slideCount}`);
  }
  if (Number.isFinite(expectedMasterCount) && expectedMasterCount > 0 && masterCount !== expectedMasterCount) {
    errors.push(`母版数量应为 ${expectedMasterCount}，实际为 ${masterCount}`);
  }
  if (Number.isFinite(expectedLayoutCount) && expectedLayoutCount > 0 && layoutCount !== expectedLayoutCount) {
    errors.push(`版式数量应为 ${expectedLayoutCount}，实际为 ${layoutCount}`);
  }
  for (const [role, mapping] of Object.entries(theme.frameMap["页面映射"] || {})) {
    const pageNumber = Number(mapping?.["母版页码"]);
    if (!Number.isFinite(pageNumber) || pageNumber < 1 || pageNumber > slideCount) errors.push(`页面角色“${role}”映射到无效母版页码：${mapping?.["母版页码"]}`);
  }
  if (!slideCount) errors.push("母版中未找到正文幻灯片");
  if (!masterCount || !layoutCount) errors.push("母版未保留 master → layout 层级");
  await import(pathToFileURL(theme.adapterPath).href);
  if (errors.length) throw new Error(errors.join("；"));
  console.log(JSON.stringify({ 主题: theme.name, 状态: theme["状态"], 母版页数: slideCount, 母版数量: masterCount, 版式数量: layoutCount, 结果: "通过" }, null, 2));
} catch (error) {
  console.error(`主题校验失败：${error.message}`);
  process.exitCode = 1;
}
