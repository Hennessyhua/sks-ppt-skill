import path from "node:path";

/**
 * 三棵树主题适配器只处理品牌皮肤和母版映射，不承载页面叙事逻辑。
 */
export function createThemeAdapter({ themeDir, config, frameMap }) {
  return {
    name: config["显示名称"],
    themeDir: path.resolve(themeDir),
    config,
    frameMap,
    getFrame(role) {
      return frameMap["页面映射"]?.[role] ?? frameMap["页面映射"]?.正文;
    },
    getChartColor(index) {
      const colors = config["颜色"]?.["图表顺序"] ?? [];
      return colors[index % colors.length] ?? config["颜色"]?.主绿;
    },
  };
}

export default { createThemeAdapter };
