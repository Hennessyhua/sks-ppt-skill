import fs from "node:fs/promises";
import path from "node:path";

async function writeBlob(filePath, blob) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, new Uint8Array(await blob.arrayBuffer()));
}

export async function exportQaArtifacts(presentation, outputDir) {
  await fs.mkdir(outputDir, { recursive: true });
  const slides = [];
  for (const [index, slide] of presentation.slides.items.entries()) {
    const stem = `slide-${String(index + 1).padStart(2, "0")}`;
    const png = await presentation.export({ slide, format: "png", scale: 1 });
    await writeBlob(path.join(outputDir, `${stem}.png`), png);
    const layout = await slide.export({ format: "layout" });
    await writeBlob(path.join(outputDir, `${stem}.layout.json`), layout);
    slides.push({ 页码: index + 1, 图片: `${stem}.png`, 版式: `${stem}.layout.json` });
  }
  const montage = await presentation.export({ format: "webp", montage: true, scale: 1 });
  await writeBlob(path.join(outputDir, "deck-montage.webp"), montage);
  const manifest = { 生成时间: new Date().toISOString(), 页数: slides.length, 页面: slides, 接触表: "deck-montage.webp" };
  await fs.writeFile(path.join(outputDir, "qa-report.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  return manifest;
}
