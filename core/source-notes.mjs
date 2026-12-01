export function formatSources(page = {}) {
  const rows = [
    page.source ? `来源：${page.source}` : "来源：待确认",
    page.period ? `期间：${page.period}` : "期间：待确认",
    page.basis ? `口径/单位：${page.basis}` : "口径/单位：待确认",
    page.status ? `状态：${page.status}` : "状态：待确认",
  ];
  return `[Sources]\n${rows.join("\n")}`;
}

export function writeSpeakerNotes(slide, page = {}) {
  const text = formatSources(page);
  if (slide.speakerNotes?.textFrame?.setText) slide.speakerNotes.textFrame.setText(text);
  else if (slide.speakerNotes?.setText) slide.speakerNotes.setText(text);
  slide.speakerNotes?.setVisible?.(true);
  return text;
}
