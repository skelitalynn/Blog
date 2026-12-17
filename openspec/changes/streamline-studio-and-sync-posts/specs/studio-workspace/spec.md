# Spec Delta

## Purpose

作者在私人工作台整理稿件，在单栏编辑器写作并按需预览，通过人工确认发布到现有博客，发布后在指定的 GitHub 仓库保留公开版本。

## ADDED Requirements

### Requirement: 工作台和编辑器

系统 SHALL 支持目录、拖动与菜单整理、集中设置、空白写作和链接写作、选区排版、快捷键、预览和发布前设置。

#### Scenario: 编辑

- **WHEN** 作者输入正文并切换预览
- **THEN** 保留内容和自动保存，只有再次确认才会公开

### Requirement: 公开版本同步

系统 SHALL 将确认后的公开文章及托管图片单向同步到指定 GitHub 仓库，排除私人字段。

#### Scenario: 修改

- **WHEN** 作者保存私人修订再确认更新
- **THEN** 仓库只收到确认的版本，沿用原文章路径，失败可重试

#### Scenario: 撤回与删除

- **WHEN** 作者撤回或删除公开文章
- **THEN** 从 skelitalynn/note 的 master 分支 blog 目录移除对应文件，保留 Git 历史和其他文章仍引用的图片，不修改用户自建文件

#### Scenario: 同步冲突

- **WHEN** GitHub 写入失败或检测到受管文件被手动修改
- **THEN** 保留网站保存结果，显示独立状态，作者可在设置中重试
