# SKS-PPT-Skill（三棵树主题）

面向三棵树并购、投行、董事会、投委会和管理层汇报的 Codex Skill。仓库包含三棵树 V6 视觉基准、PowerPoint 母版、品牌资产、页面规范、草稿协议、完整三阶段 SOP、校验脚本及历史样例。

## 安装

在已安装 Git 的电脑上，将公开仓库克隆到 Codex skills 目录：

```bash
git clone https://github.com/Hennessyhua/sks-ppt-skill.git "${CODEX_HOME:-$HOME/.codex}/skills/sks-ppt-skill"
```

如果目标目录已存在，先备份后更新其中的文件。安装完成后，在 Codex 对话中调用 `$sks-ppt-skill`。

## 制作流程

1. **大纲**：整理受众、目标、证据和逐页结构，提交大纲等待确认。
2. **PNG 视觉稿**：大纲确认后，使用三棵树母版制作原生幻灯片并导出 PNG；完成视觉检查后等待确认。
3. **可编辑 PPT**：视觉稿获明确确认后制作最终 PowerPoint，保留原生对象、模板层级和逐页 `[Sources]` 备注，并完成 QA。

默认视觉基准为 V6。若项目已批准其他三棵树页面或母版，整套材料按用户指定的单一基准执行。静态生成器是保留的通用原型，不能替代三阶段确认流程，也不是三棵树主题的制作入口。

## 环境要求

- Codex 中可使用本 Skill，并具备 `Presentations` 幻灯片制作与导出能力。
- Node.js 20 或更高版本，用于运行仓库中的主题与草稿校验脚本。
- Python 3 和 `unzip`，用于主题模板结构检查。
- 直接通过脚本导入或修改 PPTX 时需要 Codex 运行环境中的 `@oai/artifact-tool`。导入器会检查常见 Codex runtime 路径；若当前环境将依赖放在其他位置，可把其 `node_modules` 路径设为 `RUNTIME_NODE_MODULES`。

## 本地检查

在仓库根目录运行：

```bash
node scripts/list-themes.mjs
node scripts/validate-theme.mjs --theme "三棵树"
node scripts/validate-draft.mjs --draft "/path/to/project-ppt-draft.md"
```

完整规范见 [SKILL.md](SKILL.md) 和 [references/](references/)；三棵树资产位于 [themes/三棵树/](themes/三棵树/)。
