# SKS PPT Skill

三棵树品牌管理层、董事会、投委会及投资并购 PPT 的制作与审阅 Skill，包含三棵树视觉母版、参考页和配套规范。

## 安装

```bash
git clone https://github.com/Hennessyhua/sks-ppt-skill.git "${CODEX_HOME:-$HOME/.codex}/skills/sks-ppt-skill"
```

在 Codex 中调用：`$sks-ppt-skill`。

## 制作流程

1. **逐页大纲**：确定结论、证据、数据口径、页面展项和全稿样式；确认后进入下一阶段。
2. **整页视觉稿**：使用 Codex 内置 ImageGen 逐页生成并验收，交付确认后的图片及展项与格式交接记录。
3. **原生可编辑 PPTX**：以随附三棵树母版为基础逐页重建，并核对文字、表格、图表、固定组件和放映效果。

需要从中间阶段继续时，按 `SKILL.md` 的阶段衔接规则执行。母版、字体排版、展项交接和验收细则见 `references/`。

## 运行条件

需要可调用 Codex 内置 ImageGen 的 Codex 环境。制作原生可编辑 PPTX 时，还需要本机可用的 PowerPoint 编辑工具或经代表页验证可用的 PPTX 编辑工具，并具备渲染或回读能力；详细要求见 `references/原生PPTX重建与验收.md`。
