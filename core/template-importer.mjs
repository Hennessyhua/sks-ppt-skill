import fs from "node:fs/promises";
import os from "node:os";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

async function runtimeNodeModules() {
  const candidates = [
    process.env.RUNTIME_NODE_MODULES,
    path.join(os.homedir(), ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules"),
  ].filter(Boolean);
  for (const candidate of candidates) {
    const stat = await fs.stat(candidate).catch(() => undefined);
    if (stat?.isDirectory()) return path.resolve(candidate);
  }
  throw new Error("找不到 @oai/artifact-tool 运行时；请设置 RUNTIME_NODE_MODULES 为运行时 node_modules 的绝对路径。");
}

async function importArtifactTool() {
  const nodeModules = await runtimeNodeModules();
  const requireFromRuntime = createRequire(path.join(nodeModules, "__sks_ppt_runtime__.cjs"));
  const entrypoint = requireFromRuntime.resolve("@oai/artifact-tool");
  return import(pathToFileURL(entrypoint).href);
}

export async function loadArtifactRuntime(workspace) {
  const resolvedWorkspace = path.resolve(workspace);
  return { workspace: resolvedWorkspace, ...(await importArtifactTool()) };
}

export async function importThemeTemplate(theme, workspace) {
  const runtime = await loadArtifactRuntime(workspace);
  const template = await runtime.PresentationFile.importPptx(await runtime.FileBlob.load(theme.templatePath));
  return { ...runtime, presentation: template };
}
