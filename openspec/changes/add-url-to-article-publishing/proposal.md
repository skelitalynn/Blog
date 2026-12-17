# Proposal

## Why

作者希望把一段技术对话或一篇网页文章写成符合个人风格的博客。现有博客需要手工维护本地内容，作者还得在来源、写作工具和项目文件之间反复复制。

## What Changes

**URL-to-Article AI Publishing Workflow** 让作者从一个链接开始，在同一流程中完成写作、审稿与发布。

1. **输入来源**。粘贴 ChatGPT 或 Claude 对话分享链接，或普通网页文章链接。系统自动识别来源、提取正文并保留原始链接。
2. **生成完整初稿**。AI 结合原始链接与正文、预设的个人博客写作风格、已有 Writing Skill 和博客样文，直接写出带标题的完整 Markdown 技术文章。
3. **人工审阅与编辑**。作者在编辑页对照原始链接，修改标题，增删或改写正文，实时预览 Markdown。可以先保存草稿，之后继续编辑。
4. **确认发布**。作者选择自己创建的文件夹，核对最终版本并确认发布到现有个人博客。AI 无权发布，保存草稿或选择文件夹都不会使文章公开。

## Capabilities

### New Capabilities

- `article-drafting` [验收规范](specs/article-drafting/spec.md)覆盖链接识别、正文提取和个性化成稿。
- `article-publishing` [验收规范](specs/article-publishing/spec.md)覆盖审稿、草稿保存、文件夹选择与人工发布。

### Modified Capabilities

无。

## Impact

计划新增作者工作区和内容写入能力，沿用现有博客的公开路由与阅读体验。需要处理 Markdown 与旧文章的兼容、草稿隔离和发布后的内容刷新。详见[设计](design.md)和[实施清单](tasks.md)。

实施进度见任务清单。范围不含批量采集、自动发布或重做公开站点。
