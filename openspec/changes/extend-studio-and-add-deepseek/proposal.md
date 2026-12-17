# Proposal

## Why

作者能在 Studio 写稿、发布，却无法在发布后修订或撤回文章。草稿、已发布文章与写作设置共用一份文件，自动保存会放大整库写入的冲突。作者已选定 DeepSeek 作为首个站内直连模型服务。

## What Changes

本期目标是让作者能放心地修改文章、备份数据，并从公开来源生成可审阅的初稿。当前为提案，尚未启用 DeepSeek。

| 优先级 | 工作 | 验收重点 |
| --- | --- | --- |
| P0 | 全量 Markdown 导出、按文章独立存储 | 先验证备份，再迁移，可回退 |
| P0 | 编辑已发布文章、确认更新、撤回和删除 | 未确认的修改保持私有，旧链接不变 |
| P0 | 文件夹重命名、移动文章、删除空文件夹 | 整理目录不影响公开状态 |
| P0 | 自动保存、粘贴和拖放图片 | 中断可恢复，草稿图片不泄露 |
| P0 | Studio 服务端直连 DeepSeek | 只发送作者确认可公开的来源，保留 Codex 私人写作流程 |

### 后续路线

- P1 计划完善编辑器工具栏、快捷键、封面、自定义摘要、阅读时长、数学公式、Mermaid、移动端编辑和访客与阅读量统计。
- P2 候选包括评论、历史版本管理、多模型配置、AI 润色与扩写、翻译和定时发布。定时发布涉及当前人工确认规则，另行设计。

P1 和 P2 仅记录方向，另开变更评审。本次不改变公开站点风格、旧文章路径或作者登录方式。

## Capabilities

### New Capabilities

- `studio-management` 覆盖文章修订、撤回、删除、文件夹整理、自动保存与图片。
- `studio-portability` 覆盖导出、独立存储、兼容迁移与回退。
- `deepseek-drafting` 覆盖服务端生成、发送范围、失败恢复与人工审稿。

### Modified Capabilities

无。已有两份变更尚未归档到主规范。本提案沿用[原发布约束](../add-url-to-article-publishing/specs/article-publishing/spec.md)，保留[个人站点兼容要求](../launch-personal-site/specs/public-site/spec.md)。

## Impact

涉及 Studio 编辑器、内容读取层、私有 Blob、公开索引和部署环境配置。DeepSeek 调用可能产生费用。作者稍后通过部署平台提供密钥。详见[设计](design.md)与[实施清单](tasks.md)。
