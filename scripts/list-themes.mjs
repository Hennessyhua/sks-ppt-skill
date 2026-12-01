import { listThemes, readThemeRegistry } from "../core/theme-loader.mjs";

const registry = await readThemeRegistry();
const themes = await listThemes();
console.log(`默认主题：${registry["默认主题"]}`);
for (const theme of themes) console.log(`${theme["显示名称"]}\t${theme["状态"]}\t${theme["适用场景"]?.join("、") || ""}`);
