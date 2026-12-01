import fs from "node:fs/promises";
import path from "node:path";

const HERE = path.dirname(new URL(import.meta.url).pathname);
const THEMES_DIR = path.resolve(HERE, "../themes");
const REGISTRY_PATH = path.join(THEMES_DIR, "theme-registry.json");

async function readJson(filePath) {
  return JSON.parse(await fs.readFile(filePath, "utf8"));
}

export async function readThemeRegistry() {
  return readJson(REGISTRY_PATH);
}

export async function listThemes() {
  const registry = await readThemeRegistry();
  return registry["主题"] ?? [];
}

export async function loadTheme(requestedName = "") {
  const registry = await readThemeRegistry();
  const themes = registry["主题"] ?? [];
  const name = requestedName || registry["默认主题"];
  const entry = themes.find((item) => item["显示名称"] === name || item["主题编号"] === name);
  if (!entry) {
    const available = themes.map((item) => item["显示名称"]).join("、") || "无";
    throw new Error(`主题不存在：${name}。当前可用主题：${available}`);
  }
  if (entry["状态"] !== "可用") throw new Error(`主题尚未启用：${entry["显示名称"]}（状态：${entry["状态"]}）`);
  const configPath = path.resolve(THEMES_DIR, entry["配置文件"]);
  const templatePath = path.resolve(THEMES_DIR, entry["模板文件"]);
  const frameMapPath = path.resolve(THEMES_DIR, entry["框架映射"]);
  const [config, frameMap] = await Promise.all([readJson(configPath), readJson(frameMapPath)]);
  for (const required of [configPath, templatePath, frameMapPath]) {
    await fs.access(required).catch(() => { throw new Error(`主题文件不存在：${required}`); });
  }
  const adapterPath = path.join(path.dirname(configPath), "theme-adapter.mjs");
  await fs.access(adapterPath).catch(() => { throw new Error(`主题适配器不存在：${adapterPath}`); });
  return { ...entry, name: entry["显示名称"], themeDir: path.dirname(configPath), configPath, templatePath, frameMapPath, adapterPath, config, frameMap };
}

export function resolveThemeName({ explicitTheme = "", draftTheme = "", defaultTheme = "三棵树" } = {}) {
  return explicitTheme || draftTheme || defaultTheme;
}
