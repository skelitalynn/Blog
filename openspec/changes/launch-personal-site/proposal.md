# Proposal

## Why

读者需要在个人域名下认识 Skelita Lynn、查看真实项目、阅读并订阅技术文章。当前项目列表为示例，页面与订阅的站点信息不一致。

## What Changes
- V1 在公开页面延迟加载可在视口内自由移动、松手停留的原创红色短发像素桌宠，通过互动菜单按需打开访客留言簿，Studio 设置提供审核、回复与删除。保留原导航、布局和样式。
- About 和 Projects 在首屏直接展示作者可用的管理按钮，取消进入页面后的权限查询。
- 两页共用细手写项目图，作者登录后在 Projects 增删、编辑项目与标签，在 About 选择三项。访客按标签筛选。Posts 搜索与标题基线对齐。
- About 先展示纵向排列的三个项目，每个项目左侧是白底圆角黑字手写名称图片，右侧是一至两句简介，随后展示最近三篇文章。
- 桌面版心随窗口伸缩并增加两侧留白，文章和编辑器保留行宽上限。浏览器图标沿用圆形 About 头像，仅等比放大和居中，保留原画。

- 保留极简导航、头像、字体、明暗主题与旧文章网址，在 About 补充精选项目、近期文章和 RSS。
- 统一页面元数据、订阅与索引地址，验证后切换 skelita.com。
- 分离文章元数据读取和正文展示，为后续 Markdown 接入保留现有段落格式。

## Capabilities

### New Capabilities

- `public-site` 个人主页、真实项目与可订阅的技术博客。

### Modified Capabilities

无。

## Impact

本阶段涉及公开页面、内容层、Vercel 和 DNSPod。后续依次推进 Markdown 与分类、私人 Studio、[人工审稿的 AI 写作流程](../add-url-to-article-publishing/proposal.md)和阅读体验增强。本阶段不开放后台或改写旧文。
