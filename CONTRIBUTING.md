# 贡献指南

按 [README](README.md) 启动项目。提交问题时，请附上复现步骤、预期结果和实际结果。涉及页面显示时，请补充浏览器和窗口尺寸，截图中请遮盖个人信息。

## 开始修改前

- 修正文档、拼写和链接可以直接提交小范围改动。
- 新增功能或改变现有行为时，先查看 [OpenSpec 变更](openspec/changes/)。在提案中说明目标、影响范围、风险和验收场景，确认方案后再实施。
- 重构时保留现有页面外观、交互和公开链接。若必须改变，请在实施前说明影响。

## 使用 OpenSpec

项目的 Codex 技能位于 [.agents/skills](.agents/skills/)。使用 `openspec-propose` 起草提案，确认后用 `openspec-apply-change` 实施，验收通过后用 `openspec-archive-change` 归档。

也可以直接在仓库根目录查看和校验变更。以下命令以文章发布提案为例。

```bash
npx --yes @fission-ai/openspec@2.4.1 list
npx --yes @fission-ai/openspec@2.4.1 status --change add-url-to-article-publishing
npx --yes @fission-ai/openspec@2.4.1 validate add-url-to-article-publishing --strict
```

## 提交前检查

- 文档改动请检查相对链接和示例命令。涉及规范时，运行对应变更的严格校验。
- 代码改动请运行 `npm run lint` 和 `npm run build`。涉及页面时，检查桌面和移动端，并在拉取请求中附上前后截图。
- 文章改动请检查详情地址、标签筛选、RSS 和站点地图。不要提交私人草稿、密钥或本地环境文件。
- 提交说明聚焦一项改动，例如 `docs: 补充本地启动说明`。拉取请求中写明改动目的、验证结果和未验证的部分。
