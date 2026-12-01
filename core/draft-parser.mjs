import fs from "node:fs/promises";

function clean(value) {
  return String(value ?? "").trim();
}

function fieldFromLines(lines, names) {
  const wanted = names.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const pattern = new RegExp(`^\\s*[-*]?\\s*(?:${wanted})\\s*[：:]\\s*(.*)$`, "i");
  for (const line of lines) {
    const match = line.match(pattern);
    if (match && clean(match[1])) return clean(match[1]);
  }
  return "";
}

function parseFrontMatter(lines) {
  if (lines[0]?.trim() !== "---") return {};
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === "---");
  if (end < 0) return {};
  const result = {};
  for (const line of lines.slice(1, end)) {
    const match = line.match(/^\s*([^:#：]+)\s*[：:]\s*(.*)$/);
    if (match) result[clean(match[1])] = clean(match[2]);
  }
  return result;
}

function extractPageBlocks(lines) {
  const headings = [];
  lines.forEach((line, index) => {
    const match = line.match(/^###\s+(.+?)\s*$/);
    if (match) headings.push({ index, title: clean(match[1]) });
  });
  const pages = [];
  for (let i = 0; i < headings.length; i += 1) {
    const current = headings[i];
    const match = current.title.match(/^(?:P\s*0*(\d{1,3})|第\s*0*(\d{1,3})\s*页)(?:\s*[｜|:：-]\s*)?(.*)$/i);
    if (!match) continue;
    const number = Number.parseInt(match[1] || match[2], 10);
    const end = headings[i + 1]?.index ?? lines.length;
    const blockLines = lines.slice(current.index + 1, end);
    const page = {
      number,
      id: `P${String(number).padStart(2, "0")}`,
      title: clean(match[3]) || current.title,
      lines: blockLines,
      role: fieldFromLines(blockLines, ["页面角色", "页面类型"]),
      section: fieldFromLines(blockLines, ["所属章节", "章节"]),
      question: fieldFromLines(blockLines, ["本页问题", "要回答的问题"]),
      conclusion: fieldFromLines(blockLines, ["本页结论", "页面结论"]),
      mainTitle: fieldFromLines(blockLines, ["主标题", "结论式标题"]),
      subtitle: fieldFromLines(blockLines, ["副标题", "副标题判断句"]),
      leftColumnTitle: fieldFromLines(blockLines, ["左栏标题", "增长逻辑标题"]),
      rightColumnTitle: fieldFromLines(blockLines, ["右栏标题", "竞争壁垒标题"]),
      driverPanelHeading: fieldFromLines(blockLines, ["驱动因素标题", "右侧因素标题"]),
      exhibit: fieldFromLines(blockLines, ["主体展项", "展项", "图表", "表格"]),
      source: fieldFromLines(blockLines, ["来源", "数据来源"]),
      period: fieldFromLines(blockLines, ["期间", "截止日期"]),
      basis: fieldFromLines(blockLines, ["口径/单位", "口径", "单位"]),
      status: fieldFromLines(blockLines, ["状态", "状态标签"]),
      notes: fieldFromLines(blockLines, ["注释", "讲稿备注"]),
      analysis: [],
    };
    for (const line of blockLines) {
      const point = line.match(/^\s*(?:[-*]\s*)?(?:论述\s*)?(\d+)[.)：:]\s*(.*)$/);
      if (point && /[\u4e00-\u9fff]/.test(clean(point[2]))) page.analysis.push(clean(point[2]));
      const namedPoint = line.match(/^\s*[-*]\s*论述\s*\d+\s*[：:]\s*(.*)$/);
      if (namedPoint && clean(namedPoint[1])) page.analysis.push(clean(namedPoint[1]));
    }
    pages.push(page);
  }
  return pages;
}

function parseChapters(lines) {
  const start = lines.findIndex((line) => /^##\s+.*章节.*页面/.test(line));
  if (start < 0) return [];
  const end = lines.findIndex((line, index) => index > start && /^##\s+/.test(line));
  const sectionLines = lines.slice(start + 1, end < 0 ? lines.length : end);
  return sectionLines
    .map((line) => line.match(/^###\s+(?:第\s*)?([^｜|：:]+?)(?:\s*[｜|：:]\s*)(.+)$/))
    .filter(Boolean)
    .map((match, index) => ({ 编号: clean(match[1]).replace(/^第\s*/, "").replace(/\s*章$/, "") || String(index + 1), 名称: clean(match[2]) }));
}

export function parseDraft(text, sourcePath = "") {
  const lines = String(text ?? "").replaceAll("\r\n", "\n").split("\n");
  const frontMatter = parseFrontMatter(lines);
  const themeLine = lines.find((line) => /^\s*[-*]?\s*主题\s*[：:]/.test(line));
  const theme = clean(frontMatter["主题"] || themeLine?.split(/[：:]/).slice(1).join(":") || "");
  const project = fieldFromLines(lines, ["项目名称"]);
  const audience = fieldFromLines(lines, ["汇报对象"]);
  const purpose = fieldFromLines(lines, ["汇报目的"]);
  const task = fieldFromLines(lines, ["一句话沟通任务"]);
  const claim = fieldFromLines(lines, ["总体主张", "核心结论"]);
  const pages = extractPageBlocks(lines).sort((a, b) => a.number - b.number);
  return {
    sourcePath,
    rawText: String(text ?? ""),
    frontMatter,
    theme,
    项目信息: { 项目名称: project, 汇报对象: audience, 汇报目的: purpose, 一句话沟通任务: task, 总体主张: claim },
    chapters: parseChapters(lines),
    pages,
  };
}

export async function readDraft(filePath) {
  const text = await fs.readFile(filePath, "utf8");
  return parseDraft(text, filePath);
}

export function pageHasBodyEvidence(page) {
  const role = `${page.role} ${page.title}`;
  const architecturePage = /封面|目录|章节分页|章节页|导航/.test(role);
  return architecturePage || Boolean(page.exhibit || page.analysis.length);
}

export function pageHasSources(page) {
  return Boolean(page.source || page.notes || /待确认|来源/.test(page.status));
}

export function validateDraft(draft) {
  const errors = [];
  const warnings = [];
  if (!draft.chapters.length) errors.push("缺少章节结构：请至少填写一章，并明确章节结论和页面清单");
  if (!/^\s*##\s+.*章节.*页面/m.test(draft.rawText)) errors.push("缺少“章节与页面架构”章节");
  if (!draft.pages.length) errors.push("没有识别到页面契约：请使用“### P01｜页面标题”形式填写页面");
  const roles = draft.pages.map((page) => page.role).join(" ");
  for (const role of ["封面", "目录", "章节分页"]) if (!new RegExp(role).test(roles)) errors.push(`缺少固定导航页面：${role}`);
  const bodyPages = draft.pages.filter((page) => !/封面|目录|章节分页|章节页/.test(`${page.role} ${page.title}`));
  if (!bodyPages.length) errors.push("缺少正文页面：至少填写一个正文主体页面");
  for (const page of draft.pages) {
    const label = `${page.id} ${page.title}`;
    const architecture = /封面|目录|章节分页|章节页/.test(`${page.role} ${page.title}`);
    if (architecture) continue;
    if (!page.mainTitle && !page.conclusion) errors.push(`${label} 缺少主标题或页面结论`);
    if (!page.subtitle) errors.push(`${label} 缺少副标题`);
    if (!page.exhibit) errors.push(`${label} 缺少主体展项`);
    if (!page.analysis.length) errors.push(`${label} 缺少分析论述`);
    if (!pageHasSources(page)) errors.push(`${label} 缺少来源或讲稿备注`);
  }
  return { errors, warnings };
}

