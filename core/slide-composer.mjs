import { writeSpeakerNotes } from "./source-notes.mjs";

function color(theme, group, key, fallback) {
  return theme.config?.[group]?.[key] ?? fallback;
}

function frame(theme) {
  const margin = theme.config?.版心?.左 ?? 50;
  const right = theme.config?.版心?.右 ?? 1230;
  return { left: margin, right, width: right - margin };
}

function textStyle(theme, kind, overrides = {}) {
  const spec = theme.config?.字体?.[kind] ?? {};
  const normalizedOverrides = { ...overrides };
  if (normalizedOverrides.align && !normalizedOverrides.alignment) normalizedOverrides.alignment = normalizedOverrides.align;
  if (normalizedOverrides.valign && !normalizedOverrides.verticalAlignment) normalizedOverrides.verticalAlignment = normalizedOverrides.valign;
  delete normalizedOverrides.align;
  delete normalizedOverrides.valign;
  return {
    fontSize: (spec.字号 ?? 12) * 4 / 3,
    bold: spec.粗细 === "粗体",
    color: spec.颜色 ?? "#222222",
    typeface: theme.config?.字体?.主字体 ?? "微软雅黑",
    ...normalizedOverrides,
  };
}

function setText(shape, value, style) {
  shape.text = String(value ?? "");
  shape.text.style = style;
  shape.text.autoFit = "none";
  shape.text.wrap = "square";
  return shape;
}
function addText(slide, position, value, style, name) {
  const shape = slide.shapes.add({
    geometry: "textbox",
    name,
    position,
    fill: "none",
    line: { style: "solid", fill: "none", width: 0 },
  });
  return setText(shape, value, style);
}

function addRectText(slide, position, value, fill, lineFill, style, name) {
  const shape = slide.shapes.add({
    geometry: "rect",
    name,
    position,
    fill,
    line: { style: "solid", fill: lineFill, width: lineFill === "none" ? 0 : 1 },
  });
  return setText(shape, value, style);
}

function addRoundedRectText(slide, position, value, fill, lineFill, style, name, radius = 10) {
  const shape = slide.shapes.add({
    geometry: "rect",
    name,
    position,
    fill,
    line: { style: "solid", fill: lineFill, width: lineFill === "none" ? 0 : 1 },
    borderRadius: radius,
  });
  return setText(shape, value, style);
}

function addTopChrome(slide, theme, title, pageRole) {
  const page = frame(theme);
  addText(slide, { left: page.left, top: 40, width: page.width, height: 68 }, title, textStyle(theme, "主标题", { bold: false, alignment: "left" }), "主标题");
}

function addSubtitle(slide, theme, subtitle) {
  const component = theme.config?.正文组件?.固定副标题栏 ?? theme.config?.正文组件?.摘要总结带 ?? {};
  const page = frame(theme);
  const top = component.顶部 ?? 118;
  const height = component.高度 ?? 110;
  const left = component.左侧 ?? page.left;
  const width = component.宽度 ?? page.width;
  const summary = String(subtitle ?? "").trim() || "页面摘要待补充";
  addRoundedRectText(
    slide,
    { left, top, width, height },
    summary,
    component.底色 ?? color(theme, "颜色", "副标题底色", "#009242"),
    "none",
    textStyle(theme, "副标题", { fontSize: component.字号 ?? 11, color: component.文字色 ?? color(theme, "颜色", "白色", "#FFFFFF"), alignment: "left", verticalAlignment: "middle", insets: component.内边距 ?? { left: 20, right: 18, top: 14, bottom: 12 } }),
    "摘要总结带",
    component.圆角 ?? 24,
  );
  slide.shapes.add({ geometry: "rect", name: "固定副标题栏配套红色收口线", position: { left, top: top + height, width: component.底线宽度 ?? width, height: component.底线高度 ?? 3 }, fill: component.底线色 ?? color(theme, "颜色", "强调红", "#E60112"), line: { style: "solid", fill: "none", width: 0 } });
}

function addAnalysis(slide, theme, page, top = 493) {
  const pageFrame = frame(theme);
  const points = page.analysis?.length ? page.analysis : [page.conclusion || "分析论述待补充"];
  const value = points.map((point) => `• ${point}`).join("\n");
  addRectText(
    slide,
    { left: pageFrame.left, top, width: pageFrame.width, height: 116 },
    value,
    color(theme, "颜色", "分析框底色", "#F4F4F4"),
    color(theme, "颜色", "分析框边框", "#D9D9D9"),
    textStyle(theme, "正文", { color: color(theme, "颜色", "正文", "#222222"), valign: "middle" }),
    "浅绿色分析框",
  );
}

function addFootnote(slide, theme, page) {
  const pageFrame = frame(theme);
  const note = [page.source && `来源：${page.source}`, page.period && `期间：${page.period}`, page.basis && `口径/单位：${page.basis}`, page.status && `状态：${page.status}`].filter(Boolean).join("｜") || "来源：待确认｜口径/单位：待确认";
  addText(slide, { left: pageFrame.left, top: 666, width: pageFrame.width, height: 18 }, note, textStyle(theme, "注释", { color: color(theme, "颜色", "注释", "#666666") }), "注释");
}

function addPageNumber(slide, number, theme) {
  if (!Number.isFinite(Number(number))) return;
  addText(slide, { left: 1185, top: 688, width: 45, height: 20 }, String(number).padStart(2, "0"), textStyle(theme, "注释", {
    typeface: theme.config?.字体?.备用字体 ?? "Arial",
    color: color(theme, "颜色", "注释", "#8A8A8A"),
    align: "right",
  }), "页码");
}

function parseTable(page) {
  return (page.lines || [])
    .filter((line) => /^\s*\|/.test(line) && !/^\s*\|?\s*:?-{2,}/.test(line))
    .map((line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim()))
    .filter((row) => row.length > 1);
}

function parseChart(page) {
  const rows = [];
  for (const line of page.lines || []) {
    const match = line.match(/^\s*[-*]?\s*([^：:|]+?)\s*[：:]\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (match) rows.push({ category: match[1].trim(), value: Number(match[2]) });
  }
  return rows;
}

function parseExhibitDetails(page) {
  const lines = page.lines || [];
  const start = lines.findIndex((line) => /^\s*[-*]?\s*(?:主体展项|图表\/主体展项|展项|图表)\s*[：:]/.test(line));
  if (start < 0) return [];
  const details = [];
  for (const line of lines.slice(start + 1)) {
    if (/^\s*[-*]?\s*(?:分析论述|注释|讲稿备注|来源|期间|口径|状态)\s*[：:]/.test(line)) break;
    const match = line.match(/^\s*[-*]\s+(.+)$/);
    if (match && match[1].trim()) details.push(match[1].trim());
  }
  return details;
}

function splitExhibitDetail(detail) {
  const toneMatch = String(detail).match(/^(负面|负向|风险|不利|正面|正向|机会|有利)\s*[：:]\s*(.*)$/);
  const tone = toneMatch && /^(?:负面|负向|风险|不利)$/.test(toneMatch[1]) ? "negative" : "positive";
  const content = toneMatch ? toneMatch[2].trim() : String(detail);
  const match = content.match(/^([^：:]{2,28})\s*[：:，,]\s*(.*)$/);
  if (!match) return { label: "要点", value: content, tone };
  return { label: match[1].trim(), value: match[2].trim() || content, tone };
}

function addExhibitRows(slide, theme, page, details) {
  const pageFrame = frame(theme);
  const top = 192;
  const height = 282;
  const gap = 1;
  const isTimeline = /时间表|时间线|关键路径|节点/.test(`${page.title} ${page.exhibit}`) || details.length >= 8;
  const columns = isTimeline ? 2 : 1;
  const rowsPerColumn = Math.ceil(details.length / columns);
  const rowHeight = Math.max(31, Math.min(54, Math.floor((height - gap * (rowsPerColumn - 1)) / rowsPerColumn)));
  const labelWidth = isTimeline ? 156 : 235;
  const columnGap = 14;
  const columnWidth = (pageFrame.width - columnGap * (columns - 1)) / columns;
  const fills = ["#FFFFFF", "#F7FBF8"];
  details.forEach((detail, index) => {
    const column = isTimeline ? Math.floor(index / rowsPerColumn) : 0;
    const row = isTimeline ? index % rowsPerColumn : index;
    const { label, value } = splitExhibitDetail(detail);
    const left = pageFrame.left + column * (columnWidth + columnGap);
    const topRow = top + row * (rowHeight + gap);
    addRectText(
      slide,
      { left, top: topRow, width: labelWidth, height: rowHeight },
      label,
      color(theme, "颜色", "表头底色", "#E7F5EC"),
      color(theme, "颜色", "分析框边框", "#D9DEE2"),
      textStyle(theme, "表格", { bold: true, color: color(theme, "颜色", "深绿", "#026C37"), valign: "middle" }),
      `展项标签-${index + 1}`,
    );
    addRectText(
      slide,
      { left: left + labelWidth, top: topRow, width: columnWidth - labelWidth, height: rowHeight },
      value,
      fills[row % fills.length],
      color(theme, "颜色", "分析框边框", "#D9DEE2"),
      textStyle(theme, "表格", { color: color(theme, "颜色", "正文", "#222222"), valign: "middle" }),
      `展项内容-${index + 1}`,
    );
  });
  return { type: isTimeline ? "timeline-table" : "detail-table", native: true };
}

function addExhibit(slide, theme, page) {
  const pageFrame = frame(theme);
  const tableRows = parseTable(page);
  const chartRows = parseChart(page);
  const details = parseExhibitDetails(page);
  const description = `${page.exhibit || "主体展项"}`;
  const wantsTable = /表格|矩阵|清单|条款/.test(description) || tableRows.length > 1;
  const wantsChart = /图表|柱|折线|饼|环|趋势|结构|份额|规模/.test(description) || chartRows.length > 1;
  if (wantsTable && tableRows.length > 1) {
    const table = slide.tables.add({
      rows: tableRows.length,
      columns: Math.max(...tableRows.map((row) => row.length)),
      left: pageFrame.left,
      top: 195,
      width: pageFrame.width,
      height: 280,
      values: tableRows,
    });
    table.styleOptions = { headerRow: true, bandedRows: true };
    table.borders.assign({ style: "solid", fill: color(theme, "颜色", "分析框边框", "#D0D5D9"), width: 1 });
    for (let row = 0; row < table.rowCount; row += 1) {
      for (let column = 0; column < table.columnCount; column += 1) {
        const cell = table.getCell(row, column);
        cell.fill = row === 0 ? color(theme, "颜色", "表头底色", "#E7F5EC") : (row % 2 ? "#FFFFFF" : color(theme, "颜色", "分析框底色", "#F3FAF6"));
        cell.text.style = textStyle(theme, "表格", {
          typeface: theme.config?.字体?.主字体 ?? "微软雅黑",
          color: row === 0 ? color(theme, "颜色", "深绿", "#026C37") : color(theme, "颜色", "正文", "#222222"),
          bold: row === 0,
          align: "center",
          valign: "middle",
          autoFit: "none",
        });
      }
    }
    return { type: "table", native: true };
  }
  if (wantsChart && chartRows.length > 1) {
    const colors = theme.config?.颜色?.图表顺序 ?? ["#6B8E7A", "#4B6FAD", "#D99559"];
    const chartType = /饼|环/.test(description) ? "doughnut" : /折线|趋势/.test(description) ? "line" : "bar";
    const chartConfig = {
      position: { left: pageFrame.left, top: 195, width: pageFrame.width, height: 275 },
      categories: chartRows.map((row) => row.category),
      series: [{ name: "指标", values: chartRows.map((row) => row.value), fill: colors[0], points: chartRows.map((_, index) => ({ idx: index, fill: colors[index % colors.length] })) }],
      hasLegend: false,
      dataLabels: { showValue: true, position: "outEnd" },
      yAxis: { majorGridlines: { style: "solid", fill: "#D0D5D9", width: 1 } },
    };
    if (chartType === "bar") chartConfig.barOptions = { direction: "column", grouping: "clustered", varyColors: false, gapWidth: 55 };
    if (chartType === "line") chartConfig.lineOptions = { grouping: "standard", smooth: false, varyColors: false };
    if (chartType === "doughnut") { chartConfig.hasLegend = true; chartConfig.doughnutOptions = { holeSize: 55, firstSliceAngle: 0 }; }
    slide.charts.add(chartType, chartConfig);
    return { type: "chart", native: true };
  }
  if (details.length > 0) return addExhibitRows(slide, theme, page, details);
  addRectText(slide, { left: pageFrame.left, top: 195, width: pageFrame.width, height: 275 }, description || "主体展项待补充", "#FFFFFF", color(theme, "颜色", "分析框边框", "#D0D5D9"), textStyle(theme, "正文", { color: color(theme, "颜色", "辅助文字", "#666666"), align: "center", valign: "middle" }), "主体展项占位");
  return { type: "placeholder", native: true };
}

function addBackground(slide, colorValue) {
  slide.background.fill = colorValue;
}

function summaryBanner(page) {
  const subtitle = page.subtitle || page.question || page.conclusion;
  if (subtitle) return `• ${subtitle}`;
  const points = (page.analysis || []).slice(0, 3);
  if (points.length) return points.map((point) => `• ${point}`).join("\n");
  return "• 在此填写页面总判断、范围和关键依据";
}

function addPointHeading(slide, theme, position, title, name, options = {}) {
  const component = theme.config?.正文组件?.分点标题栏 ?? {};
  const toneMatch = String(title ?? "").match(/^(负面|负向|风险|不利|正面|正向|机会|有利)\s*[：:]\s*(.*)$/);
  const requestedTone = options.tone ?? (toneMatch && /^(?:负面|负向|风险|不利)$/.test(toneMatch[1]) ? "negative" : "positive");
  const tone = requestedTone === "negative" ? "negative" : "positive";
  const label = toneMatch ? toneMatch[2].trim() : String(title ?? "");
  const toneColors = component.颜色 ?? {};
  const fill = toneColors[tone] ?? color(theme, "颜色", tone === "negative" ? "分点标题负面底色" : "分点标题正向底色", tone === "negative" ? "#919191" : "#009242");
  const accent = component.右端强调色 ?? color(theme, "颜色", "分点标题强调色", "#52AF77");
  const accentWidth = component.右端强调宽度 ?? 58;
  const radius = component.圆角 ?? 14;
  addRoundedRectText(slide, position, label, fill, "none", textStyle(theme, "表格", { fontSize: component.字号 ?? 10, color: component.文字色 ?? "#FFFFFF", bold: true, alignment: "center", verticalAlignment: "middle", insets: { left: 8, right: accentWidth + 4, top: 2, bottom: 2 } }), name, radius);
  slide.shapes.add({ geometry: "rect", name: `${name}-弧形标记`, position: { left: position.left + position.width - accentWidth, top: position.top, width: accentWidth, height: position.height }, fill: accent, line: { style: "solid", fill: "none", width: 0 }, borderRadius: radius });
}
function addDriverBody(slide, theme, page) {
  const left = frame(theme).left;
  const green = color(theme, "颜色", "深绿", "#009242");
  const pale = color(theme, "颜色", "表头底色", "#E8F5ED");
  const red = color(theme, "颜色", "强调红", "#E60112");
  const details = parseExhibitDetails(page);
  addTopChrome(slide, theme, page.mainTitle || page.conclusion || page.title || "市场增长逻辑", page.role);
  addSubtitle(slide, theme, summaryBanner(page));

  addText(slide, { left, top: 240, width: 610, height: 24 }, page.driverHeading || "三大增长支柱", textStyle(theme, "表格", { fontSize: 14, bold: true, color: red }), "增长支柱小标题");
  const cardWidth = 381;
  const cardGap = 15;
  const cardDefaults = ["房地产修复", "政策支撑", "递延需求释放"];
  for (let index = 0; index < 3; index += 1) {
    const detail = details[index] || `${cardDefaults[index]}：填写事实、期间和对市场的影响`;
    const item = splitExhibitDetail(detail.replace(/^(?:左栏|右栏|指标)\s*[：:]/, ""));
    const x = left + index * (cardWidth + cardGap);
    addPointHeading(slide, theme, { left: x, top: 270, width: cardWidth, height: 36 }, `${index + 1}. ${item.label || cardDefaults[index]}`, `驱动卡标题-${index + 1}`, { tone: item.tone });
    addRoundedRectText(slide, { left: x, top: 306, width: cardWidth, height: 94 }, item.value || "填写可核验事实，说明作用路径并标注期间。", pale, "#D9E3DD", textStyle(theme, "正文", { fontSize: 13, verticalAlignment: "top", insets: { left: 14, right: 12, top: 10, bottom: 8 } }), `驱动卡内容-${index + 1}`, 8);
  }

  addText(slide, { left, top: 407, width: 650, height: 24 }, page.evidenceHeading || "市场规模、趋势与底层驱动", textStyle(theme, "表格", { fontSize: 14, bold: true, color: red }), "证据区小标题");
  const tableRows = parseTable(page);
  const values = (tableRows.length > 1 ? tableRows.slice(0, 6) : [["细分市场", "基期", "目标期", "复合增速", "占比变化"], ["[类别 A]", "[数值]", "[数值]", "[百分比]", "[说明]"], ["[类别 B]", "[数值]", "[数值]", "[百分比]", "[说明]"], ["[类别 C]", "[数值]", "[数值]", "[百分比]", "[说明]"], ["[类别 D]", "[数值]", "[数值]", "[百分比]", "[说明]"]])
    .map((row) => Array.from({ length: 5 }, (_, index) => row[index] ?? ""));
  const table = slide.tables.add({ rows: values.length, columns: 5, left, top: 445, width: 380, height: 208, values });
  table.styleOptions = { headerRow: false, bandedRows: false };
  table.borders.assign({ style: "solid", fill: "#E1E1E1", width: 0.5 });
  for (let row = 0; row < table.rowCount; row += 1) for (let column = 0; column < table.columnCount; column += 1) {
    const cell = table.getCell(row, column);
    cell.fill = row === 0 || column === 0 ? pale : "#FFFFFF";
    cell.text.style = textStyle(theme, "表格", { fontSize: 12, color: column === 0 ? green : "#1F1F1F", bold: row === 0 || column === 0, alignment: "center", verticalAlignment: "middle", autoFit: "none" });
  }

  addText(slide, { left: 449, top: 407, width: 381, height: 24 }, page.chartHeading || "宏观预测趋势", textStyle(theme, "表格", { fontSize: 14, bold: true, color: red }), "趋势图小标题");
  const chartRows = parseChart(page);
  if (chartRows.length > 1) {
    slide.charts.add("line", {
      position: { left: 449, top: 439, width: 381, height: 234 },
      categories: chartRows.map((row) => row.category),
      series: [{ name: page.chartSeries || "市场趋势", values: chartRows.map((row) => row.value), line: { fill: green, width: 2 }, marker: { symbol: "circle", size: 4 } }],
      hasLegend: true,
      lineOptions: { grouping: "standard", smooth: false, varyColors: false },
      dataLabels: { showValue: true, position: "above" },
      yAxis: { majorGridlines: { style: "solid", fill: "#D9D9D9", width: 1 } },
    });
  } else {
    addRoundedRectText(slide, { left: 449, top: 439, width: 381, height: 234 }, "在此放置原生折线图\n类别、单位、期间和图例按源模板保持清晰", "#FFFFFF", "#D9D9D9", textStyle(theme, "注释", { alignment: "center", verticalAlignment: "middle" }), "原生折线图占位", 4);
  }

  addPointHeading(slide, theme, { left: 845, top: 439, width: 381, height: 36 }, page.driverPanelHeading || "底层宏观驱动因素", "底层因素标题", { tone: "negative" });
  const panelText = (page.analysis || []).slice(0, 4).map((point) => `• ${point}`).join("\n") || "• 填写宏观数据及其对市场的作用\n• 标明基准、期间和预测状态";
  addRoundedRectText(slide, { left: 845, top: 475, width: 381, height: 178 }, panelText, color(theme, "颜色", "分析框底色", "#F4F4F4"), color(theme, "颜色", "分析框边框", "#D9D9D9"), textStyle(theme, "正文", { fontSize: 13, verticalAlignment: "top", insets: { left: 14, right: 12, top: 12, bottom: 8 } }), "底层驱动因素面板", 5);
  addFootnote(slide, theme, page);
}

function addDualEvidenceBody(slide, theme, page) {
  const left = frame(theme).left;
  const green = color(theme, "颜色", "深绿", "#009242");
  const red = color(theme, "颜色", "强调红", "#E60112");
  const pale = color(theme, "颜色", "表头底色", "#E8F5ED");
  const details = parseExhibitDetails(page);
  addTopChrome(slide, theme, page.mainTitle || page.conclusion || page.title || "增长逻辑与竞争壁垒", page.role);
  addSubtitle(slide, theme, summaryBanner(page));

  const metrics = details.filter((detail) => /^指标\s*[：:]/.test(detail)).map((detail) => splitExhibitDetail(detail.replace(/^指标\s*[：:]/, "")));
  const fallbackMetrics = [
    { label: "2025", value: "[关键数值]", note: "收入与份额" },
    { label: "2026E", value: "[关键数值]", note: "产品结构" },
    { label: "2030F", value: "[关键数值]", note: "预测复合增速" },
    { label: "盈利能力", value: "[关键数值]", note: "利润率与回报" },
  ];
  const cardGap = 12;
  const cardWidth = (frame(theme).width - cardGap * 3) / 4;
  for (let index = 0; index < 4; index += 1) {
    const metric = metrics[index] || fallbackMetrics[index];
    const x = left + index * (cardWidth + cardGap);
    addRoundedRectText(slide, { left: x, top: 244, width: cardWidth, height: 104 }, "", "#FAFAFA", "#D9D9D9", textStyle(theme, "正文"), `KPI卡-${index + 1}`, 4);
    addText(slide, { left: x + 12, top: 251, width: cardWidth - 24, height: 22 }, metric.label, textStyle(theme, "表格", { fontSize: 12, bold: true, color: "#1F1F1F", alignment: "center" }), `KPI名称-${index + 1}`);
    addText(slide, { left: x + 10, top: 274, width: cardWidth - 20, height: 35 }, metric.value, textStyle(theme, "正文", { fontSize: 22, color: red, alignment: "center" }), `KPI数值-${index + 1}`);
    slide.shapes.add({ geometry: "rect", name: `KPI红色短线-${index + 1}`, position: { left: x + cardWidth * 0.39, top: 310, width: cardWidth * 0.22, height: 4 }, fill: red, line: { style: "solid", fill: "none", width: 0 } });
    addText(slide, { left: x + 8, top: 317, width: cardWidth - 16, height: 22 }, metric.note || "期间｜单位｜状态", textStyle(theme, "注释", { fontSize: 11, color: "#333333", alignment: "center" }), `KPI说明-${index + 1}`);
  }

  const leftEvidence = [];
  const rightEvidence = [];
  const evidence = details.filter((detail) => !/^指标\s*[：:]/.test(detail));
  for (const detail of evidence) {
    if (/^(右|右栏|竞争优势|竞争壁垒)\s*[：:｜|]/.test(detail)) rightEvidence.push(detail.replace(/^(右|右栏|竞争优势|竞争壁垒)\s*[：:｜|]\s*/, ""));
    else if (/^(左|左栏|增长逻辑|市场份额提升驱动因素)\s*[：:｜|]/.test(detail)) leftEvidence.push(detail.replace(/^(左|左栏|增长逻辑|市场份额提升驱动因素)\s*[：:｜|]\s*/, ""));
    else (leftEvidence.length <= rightEvidence.length ? leftEvidence : rightEvidence).push(detail);
  }
  const gap = 15;
  const panelWidth = (frame(theme).width - gap) / 2;
  const columns = [
    { x: left, title: page.leftColumnTitle || "市场份额提升驱动因素", rows: leftEvidence },
    { x: left + panelWidth + gap, title: page.rightColumnTitle || "竞争壁垒（支撑份额可持续提升）", rows: rightEvidence },
  ];
  columns.forEach((column, index) => {
    addPointHeading(slide, theme, { left: column.x, top: 359, width: panelWidth, height: 36 }, column.title, `双栏标题-${index + 1}`);
    addRoundedRectText(slide, { left: column.x, top: 399, width: panelWidth, height: 270 }, "", pale, "#D9E3DD", textStyle(theme, "正文"), `双栏面板-${index + 1}`, 6);
    const rows = column.rows.length ? column.rows.slice(0, 5) : ["填写证据标签：补充事实、期间和口径。", "说明这条证据如何支持页面判断。"];
    const rowHeight = Math.min(52, 252 / rows.length);
    rows.forEach((detail, row) => {
      const item = splitExhibitDetail(detail);
      const y = 405 + row * rowHeight;
      addText(slide, { left: column.x + 16, top: y, width: panelWidth - 32, height: 21 }, item.label, textStyle(theme, "表格", { fontSize: 13, bold: true, color: color(theme, "颜色", "主绿", "#069539") }), `双栏标签-${index + 1}-${row + 1}`);
      addText(slide, { left: column.x + 16, top: y + 20, width: panelWidth - 32, height: rowHeight - 19 }, `• ${item.value}`, textStyle(theme, "正文", { fontSize: 12, verticalAlignment: "top" }), `双栏证据-${index + 1}-${row + 1}`);
    });
  });
  addFootnote(slide, theme, page);
}

function planPosition(item) {
  const pos = item.position ?? {};
  return {
    left: Number(item.x ?? pos.left ?? 50),
    top: Number(item.y ?? pos.top ?? 195),
    width: Number(item.w ?? item.width ?? pos.width ?? 300),
    height: Number(item.h ?? item.height ?? pos.height ?? 80),
  };
}

function planTextStyle(theme, item = {}) {
  const kind = item.textKind ?? "正文";
  return textStyle(theme, kind, {
    fontSize: item.fontSize ?? item.fontSizePx,
    color: item.color ?? color(theme, "颜色", "正文", "#1F1F1F"),
    bold: item.bold ?? false,
    alignment: item.align ?? item.alignment ?? "left",
    verticalAlignment: item.valign ?? item.verticalAlignment ?? "middle",
    insets: item.insets ?? { left: 8, right: 8, top: 4, bottom: 4 },
  });
}
function addPlannedTable(slide, theme, item, position, name) {
  const values = item.values ?? [item.headers ?? [], ...(item.rows ?? [])];
  if (!Array.isArray(values) || values.length < 1) throw new Error(`构图方案表格缺少 values/headers：${name}`);
  const columns = Math.max(...values.map((row) => row.length));
  const table = slide.tables.add({ rows: values.length, columns, left: position.left, top: position.top, width: position.width, height: position.height, values });
  table.styleOptions = { headerRow: item.headerRow !== false, bandedRows: item.bandedRows !== false };
  table.borders.assign({ style: "solid", fill: item.borderColor ?? color(theme, "颜色", "分析框边框", "#D9D9D9"), width: item.borderWidth ?? 1 });
  for (let row = 0; row < table.rowCount; row += 1) for (let column = 0; column < table.columnCount; column += 1) {
    const cell = table.getCell(row, column);
    cell.fill = row === 0 && item.headerRow !== false
      ? item.headerFill ?? color(theme, "颜色", "表头底色", "#E8F5ED")
      : (row % 2 ? "#FFFFFF" : color(theme, "颜色", "分析框底色", "#F4F4F4"));
    cell.text.style = planTextStyle(theme, {
      textKind: "表格",
      fontSize: item.fontSize ?? theme.config?.字体?.表格?.字号,
      color: row === 0 && item.headerRow !== false ? color(theme, "颜色", "深绿", "#009242") : color(theme, "颜色", "正文", "#1F1F1F"),
      bold: row === 0 && item.headerRow !== false,
      align: item.cellAlign ?? "center",
      valign: "middle",
    });
  }
  return table;
}
function renderPlannedComponent(slide, theme, item, index) {
  const type = String(item.type ?? item.类型 ?? "text").toLowerCase();
  const name = item.name ?? item.名称 ?? `构图对象-${index + 1}`;
  const position = planPosition(item);
  const value = item.text ?? item.文本 ?? item.title ?? item.标题 ?? "";
  const style = planTextStyle(theme, item);
  if (["titlebar", "分点标题栏"].includes(type)) {
    addPointHeading(slide, theme, position, value, name, { tone: item.tone ?? item.倾向 ?? "positive" });
    return;
  }
  if (["text", "textbox", "文字"].includes(type)) {
    addText(slide, position, value, style, name);
    return;
  }
  if (["table", "表格", "matrix", "矩阵"].includes(type)) {
    addPlannedTable(slide, theme, item, position, name);
    return;
  }
  if (["chart", "图表"].includes(type)) {
    const categories = item.categories ?? [];
    const series = item.series ?? [];
    if (!categories.length || !series.length) throw new Error(`构图方案图表缺少 categories/series：${name}`);
    const chartType = item.chartType ?? "bar";
    const chartConfig = {
      position,
      categories,
      series: series.map((entry, seriesIndex) => ({
        name: entry.name ?? `系列 ${seriesIndex + 1}`,
        values: entry.values ?? [],
        fill: entry.color ?? theme.config?.颜色?.图表顺序?.[seriesIndex] ?? "#009242",
        line: entry.line,
      })),
      hasLegend: item.hasLegend ?? series.length > 1,
      dataLabels: item.dataLabels ?? { showValue: true, position: "outEnd" },
    };
    if (chartType === "bar") chartConfig.barOptions = { direction: item.direction ?? "column", grouping: item.grouping ?? "clustered", gapWidth: item.gapWidth ?? 55 };
    if (chartType === "line") chartConfig.lineOptions = { grouping: "standard", smooth: false, varyColors: false };
    if (item.yAxis !== false) chartConfig.yAxis = { majorGridlines: { style: "solid", fill: "#D9D9D9", width: 1 } };
    slide.charts.add(chartType, chartConfig);
    return;
  }
  if (["line", "rule", "连线"].includes(type)) {
    slide.shapes.add({ geometry: "line", name, position, fill: "none", line: { style: "solid", fill: item.color ?? "#AFC6B5", width: item.strokeWidth ?? 1 } });
    return;
  }
  if (["card", "卡片"].includes(type)) {
    const fill = item.fill ?? color(theme, "颜色", "浅绿", "#E8F5ED");
    addRoundedRectText(slide, position, "", fill, item.borderColor ?? "#D9E3DC", textStyle(theme, "正文"), name, item.radius ?? 8);
    if (item.title) {
      const titleHeight = item.titleHeight ?? 36;
      if (item.tone) addPointHeading(slide, theme, { ...position, height: titleHeight }, item.title, `${name}-标题`, { tone: item.tone });
      else addText(slide, { left: position.left + 12, top: position.top + 8, width: position.width - 24, height: titleHeight - 8 }, item.title, planTextStyle(theme, { textKind: "表格", fontSize: item.titleFontSize ?? 14, bold: true, color: item.titleColor ?? color(theme, "颜色", "主绿", "#069539") }), `${name}-标题`);
    }
    if (item.body) addText(slide, { left: position.left + 12, top: position.top + (item.title ? item.titleHeight ?? 36 : 8), width: position.width - 24, height: position.height - (item.title ? item.titleHeight ?? 36 : 16) }, item.body, planTextStyle(theme, { ...item, fontSize: item.bodyFontSize ?? item.fontSize, valign: "top" }), `${name}-正文`);
    return;
  }
  if (["box", "callout", "rect", "rectangle", "提示框", "矩形"].includes(type)) {
    const fill = item.fill ?? color(theme, "颜色", "分析框底色", "#F4F4F4");
    addRoundedRectText(slide, position, value, fill, item.borderColor ?? color(theme, "颜色", "分析框边框", "#D9D9D9"), style, name, item.radius ?? 6);
    return;
  }
  throw new Error(`不支持的构图对象类型“${type}”（${name}）`);
}
function addBodyContent(slide, theme, page) {
  const plan = page.compositionPlan;
  addTopChrome(slide, theme, page.mainTitle || page.conclusion || page.title || "正文页面", page.role || "正文");
  addSubtitle(slide, theme, summaryBanner(page), plan?.summary ?? {});
  if (Array.isArray(plan?.components)) {
    plan.components.forEach((item, index) => renderPlannedComponent(slide, theme, item, index));
  } else {
    addExhibit(slide, theme, page);
    addAnalysis(slide, theme, page);
  }
  addFootnote(slide, theme, page);
  writeSpeakerNotes(slide, page);
}
function addCover(presentation, theme, draft) {
  const slide = presentation.slides.add();
  const page = frame(theme);
  const main = color(theme, "颜色", "主绿", "#1F6B4C");
  addBackground(slide, "#F7FBF8");
  slide.shapes.add({ geometry: "rect", name: "封面品牌色带", position: { left: 0, top: 0, width: 22, height: 720 }, fill: main, line: { style: "solid", fill: main, width: 0 } });
  addText(slide, { left: page.left, top: 212, width: page.width, height: 90 }, draft.项目名称?.项目名称 || "项目名称", textStyle(theme, "主标题", { fontSize: 36, color: main, align: "center", bold: false }), "封面项目标题");
  addText(slide, { left: page.left, top: 320, width: page.width, height: 52 }, draft.项目名称?.汇报目的 || "并购专题汇报", textStyle(theme, "正文", { fontSize: 20, color: color(theme, "颜色", "辅助文字", "#666666"), align: "center" }), "封面汇报目的");
  addText(slide, { left: page.left, top: 620, width: page.width, height: 30 }, `主题：${theme.name}`, textStyle(theme, "注释", { align: "center" }), "封面主题");
  writeSpeakerNotes(slide, { source: draft.sourcePath, status: "草稿架构" });
  return slide;
}

function addContents(presentation, theme, draft) {
  const slide = presentation.slides.add();
  addBackground(slide, "#FFFFFF");
  const page = frame(theme);
  addText(slide, { left: page.left, top: 42, width: page.width, height: 64 }, "目录", textStyle(theme, "主标题", { fontSize: 42, bold: false }), "目录标题");
  const chapters = draft.chapters.length ? draft.chapters : [{ 名称: "章节待补充", 编号: "一" }];
  chapters.forEach((chapter, index) => {
    const top = 160 + index * 120;
    addRectText(slide, { left: page.left + 70, top, width: page.width - 140, height: 72 }, `${chapter.编号}  ${chapter.名称}`, color(theme, "颜色", "表头底色", "#E7ECE9"), color(theme, "颜色", "表头底色", "#E7ECE9"), textStyle(theme, "正文", { fontSize: 20, color: color(theme, "颜色", "深绿", "#1F6B4C"), valign: "middle" }), `目录章节-${index + 1}`);
  });
  writeSpeakerNotes(slide, { source: draft.sourcePath, status: "草稿架构" });
  return slide;
}

function addSection(presentation, theme, chapter, index) {
  const slide = presentation.slides.add();
  const main = color(theme, "颜色", "主绿", "#1F6B4C");
  addBackground(slide, main);
  addText(slide, { left: 90, top: 260, width: 1100, height: 65 }, `第 ${chapter.编号 || index + 1} 章`, textStyle(theme, "注释", { fontSize: 24, color: "#FFFFFF", align: "center" }), "章节编号");
  addRectText(slide, { left: 220, top: 335, width: 840, height: 78 }, chapter.名称 || "章节标题", "#FFFFFF", "#FFFFFF", textStyle(theme, "正文", { fontSize: 28, color: main, align: "center", valign: "middle" }), "章节标题");
  writeSpeakerNotes(slide, { source: "草稿章节架构", status: "草稿架构" });
  return slide;
}

function addBody(presentation, theme, page) {
  const slide = presentation.slides.add();
  addBackground(slide, "#FFFFFF");
  addTopChrome(slide, theme, page.mainTitle || page.conclusion || page.title || "正文页面", page.role || "正文");
  addSubtitle(slide, theme, summaryBanner(page));
  addExhibit(slide, theme, page);
  addAnalysis(slide, theme, page);
  addFootnote(slide, theme, page);
  writeSpeakerNotes(slide, page);
  return slide;
}
function findShape(slide, name) {
  return (slide.shapes?.items || []).find((shape) => shape.name === name);
}

function replaceTemplateText(slide, name, value) {
  const shape = findShape(slide, name);
  if (shape) shape.text = String(value ?? "");
  return shape;
}

function configureTemplateCover(slide, theme, draft) {
  const info = draft.项目信息 ?? {};
  replaceTemplateText(slide, "文本框 3", info.项目名称 || "项目名称｜汇报主题");
  const location = info.地点 || draft.frontMatter?.["地点"] || "地点待补充";
  const date = draft.frontMatter?.["汇报日期"] || "日期待补充";
  replaceTemplateText(slide, "文本框 1", `${location}\n${date}`);
  writeSpeakerNotes(slide, { source: draft.sourcePath, status: "模板封面" });
}
function configureTemplateContents(slide, draft) {
  const chapters = draft.chapters ?? [];
  const labels = ["一", "二", "三"];
  const titleNames = ["AutoShape 6", "AutoShape 7", "AutoShape 18"];
  const numberNames = ["AutoShape 10", "AutoShape 13", "AutoShape 16"];
  for (let index = 0; index < 3; index += 1) {
    const chapter = chapters[index];
    replaceTemplateText(slide, numberNames[index], chapter?.编号 || labels[index]);
    replaceTemplateText(slide, titleNames[index], chapter?.名称 || "章节主题待补充");
  }
  writeSpeakerNotes(slide, { source: draft.sourcePath, status: "模板目录" });
}
function configureTemplateSection(slide, chapter, index, draft) {
  replaceTemplateText(slide, "AutoShape 6", chapter?.名称 || "章节名称待补充");
  replaceTemplateText(slide, "AutoShape 10", chapter?.编号 || ["一", "二", "三"][index] || String(index + 1));
  replaceTemplateText(slide, "页码", String(index + 3).padStart(2, "0"));
  writeSpeakerNotes(slide, { source: draft.sourcePath, status: "模板章节分页" });
}
function clearTemplateBody(slide) {
  for (const table of [...(slide.tables?.items || [])]) {
    for (let row = 0; row < table.rowCount; row += 1) for (let column = 0; column < table.columnCount; column += 1) table.cells.set(row, column, "");
    slide.tables.deleteById(table.id);
  }
  for (const shape of [...(slide.shapes?.items || [])]) shape.delete();
  // Imported charts are removed through the collection API. Chart instances do
  // not expose delete(), so optional chaining silently left source charts in
  // place and caused generated charts to render on top of them.
  for (const chart of [...(slide.charts?.items || [])]) slide.charts.deleteById(chart.id);
}

function configureTemplateBody(slide, theme, page) {
  clearTemplateBody(slide);
  addBackground(slide, "#FFFFFF");
  const role = page.role || "正文";
  if (/正文双栏证据/.test(role)) addDualEvidenceBody(slide, theme, page);
  else addDriverBody(slide, theme, page);
  writeSpeakerNotes(slide, page);
}
function chapterForPage(chapters, page, index) {
  const section = page.section || "";
  return chapters.find((item) => section.includes(item.名称) || item.名称.includes(section)) || {
    编号: section.match(/第\s*(\d+)/)?.[1] || String(index + 1),
    名称: section.replace(/^第\s*\d+\s*章\s*[｜|：:]?\s*/, "") || "章节标题",
  };
}

function takePrototype(prototypes, used, page, theme) {
  const role = page.role || "正文";
  const mappedPage = Number(theme.frameMap?.["页面映射"]?.[role]?.["母版页码"]);
  const fallbackPage = Number(theme.frameMap?.["页面映射"]?.正文?.["母版页码"] ?? 4);
  const pageNumber = Number.isFinite(mappedPage) && mappedPage >= 4 ? mappedPage : fallbackPage;
  const prototype = prototypes[pageNumber - 1] || prototypes[3];
  if (!prototype) throw new Error(`模板缺少正文版式：${role}（母版页码 ${pageNumber}）`);
  if (!used.has(prototype)) {
    used.add(prototype);
    return prototype;
  }
  return prototype.duplicate();
}
export function composeDeck(Presentation, theme, draft, basePresentation = null) {
  if (theme.config?.主题编号 === "sankeshu") {
    throw new Error("三棵树正文须按已确认 PNG 使用 Presentations 重建；共用生成器的静态正文布局不适用。可用 --仅校验校验草稿。" );
  }
  const slideSize = { width: theme.config?.画布?.宽度 ?? 1280, height: theme.config?.画布?.高度 ?? 720 };
  if (!basePresentation) {
    const presentation = Presentation.create({ slideSize });
    addCover(presentation, theme, draft);
    addContents(presentation, theme, draft);
    const pages = draft.pages;
    const chapters = draft.chapters.length ? draft.chapters : [{ 编号: "一", 名称: "正文" }];
    let lastSection = "";
    for (const page of pages) {
      const chapter = page.section || "";
      if (chapter && chapter !== lastSection && !/封面|目录/.test(page.role)) {
        addSection(presentation, theme, chapterForPage(chapters, page, chapters.length), chapters.indexOf(chapterForPage(chapters, page, chapters.length)));
        lastSection = chapter;
      }
      if (/章节分页|章节页|封面|目录/.test(page.role)) continue;
      addBody(presentation, theme, page);
    }
    return presentation;
  }

  const presentation = basePresentation;
  const templateSlides = [...presentation.slides.items];
  const cover = templateSlides[0];
  const contents = templateSlides[1];
  const sectionPrototype = templateSlides[2];
  const keep = [cover, contents];
  const ordered = [cover, contents];
  const chapters = draft.chapters.length ? draft.chapters : [{ 编号: "一", 名称: "正文" }];
  const usedBodyPrototypes = new Set();
  const usedSectionPrototype = new Set();
  let lastSection = "";
  let sectionIndex = 0;
  for (const page of draft.pages) {
    if (/章节分页|章节页|封面|目录/.test(page.role || "")) continue;
    const section = page.section || "";
    if (section && section !== lastSection) {
      const sectionSlide = usedSectionPrototype.has(sectionPrototype) ? sectionPrototype.duplicate() : sectionPrototype;
      usedSectionPrototype.add(sectionPrototype);
      keep.push(sectionSlide);
      configureTemplateSection(sectionSlide, chapterForPage(chapters, page, sectionIndex), sectionIndex, draft);
      ordered.push(sectionSlide);
      lastSection = section;
      sectionIndex += 1;
    }
    const bodySlide = takePrototype(templateSlides, usedBodyPrototypes, page, theme);
    keep.push(bodySlide);
    configureTemplateBody(bodySlide, theme, page);
    ordered.push(bodySlide);
  }
  configureTemplateCover(cover, theme, draft);
  configureTemplateContents(contents, draft);

  for (const slide of [...presentation.slides.items]) {
    if (!keep.includes(slide)) slide.delete();
  }
  ordered.forEach((slide, index) => slide.moveTo(index));
  return presentation;
}
