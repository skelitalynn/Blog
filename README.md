# 0xApple's Blog

[访问博客](https://skelita.com/) · [文章](https://skelita.com/blog) · [项目](https://skelita.com/projects) · [RSS](https://skelita.com/rss.xml) · [MIT 许可证](LICENSE)

我的个人网站，用来写技术文章、记录学习过程和展示项目。网站采用 Next.js 14 App Router、React 18、TypeScript 和 Tailwind CSS。文章可以由私人 Studio 发布，也可以随代码维护。本地运行无需数据库或 CMS。

## 本地运行

建议使用 Node.js 22 和 npm。

```bash
git clone https://github.com/skelitalynn/Blog.git
cd Blog
npm ci
npm run dev
```

打开 [localhost:3000](http://localhost:3000)，首页会跳转到个人介绍。访问 [文章列表](http://localhost:3000/blog) 可按标签筛选文章，点击标题进入详情页。

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动开发服务器 |
| `npm test` | 检查内容、提取和发布规则 |
| `npm run lint` | 运行 ESLint |
| `npm run build` | 构建生产版本 |
| `npm start` | 启动已构建的生产版本 |

## 私人写作工作台

首次使用时，在浏览器打开管理员生成的私人设置文件，点击链接并自选密码。链接有效期 7 天，设置成功后自动登录并作废链接。以后在 [Studio](https://skelita.com/studio) 输入密码即可。点击「修改密码」验证当前密码后保存新密码，其他会话立即失效。会话有效期 8 小时。

本地初始化请在启动开发服务器前运行 `npm run studio:setup -- ../studio-local.html`。仅在已核对关联项目的受信环境里，使用 `vercel env run --environment production -- npm run studio:setup -- ../studio-private.html` 初始化生产环境。生成的文件必须保存在仓库外，不得分享。再次生成会替换未使用的链接。已设置密码后，初始化命令无法覆盖它。

1. 在写作设置里保存个人风格、Writing Skill 和参考文章。它们仅对作者可见。
2. 新建文章，输入公开的 ChatGPT、Claude 分享链接或网页地址。检查提取结果。需要登录、页面只提供占位符或站点拒绝访问时，可手动粘贴原文。
3. 点击「复制给 Codex」会复制包含写作资料的提示，仅在可信会话中使用。将完整 Markdown 通过「导入成稿」写入编辑器。也可直接手写。
4. 对照预览保存草稿。创建并选择私人文件夹，保存当前版本，再确认发布。文章网址后缀可选，留空时自动生成。请先核对正文中是否有私密信息。

在受信任的本项目 Codex 会话中，也可直接提供公开链接并要求写入私人草稿。仓库提供 [Codex 写作步骤](AGENTS.md) 和只支持读取写作资料、创建草稿的命令。工作区需有该项目的生产存储授权。只有作者可以在 Studio 确认发布。

生产使用私有 Vercel Blob，限生产环境连接 `BLOB_READ_WRITE_TOKEN`。本地默认使用被 Git 忽略的 `.studio/library.json`。单作者版本使用一个 JSON 文件和条件写入，接近 3.5 MB 时需清理草稿或迁移。上线前请确认访问控制，切勿把私有存储接入不可信的预览部署。

可选的直接生成使用 Vercel AI Gateway 的部署身份。确认额度、模型和隐私范围后，设置 `STUDIO_AI_ENABLED=1` 与 `STUDIO_MODEL`，重新部署。核对并确认可公开后，网关仅接收链接和正文，可能产生模型费用。私人 Skill、风格和样文仅供当前项目的 Codex 会话使用。网关无权发布。

## 随仓库发布 Markdown

在 `content/posts/` 新建 `my-article.md`，文件名即网址后缀，只用小写英文、数字和短横线。示例文件内容如下。

```markdown
---
title: 我的第一篇笔记
date: 2026-02-17
excerpt: 用一个小例子说明缓存如何工作。
tags: [Web]
---

## 一次请求

正文写在这里。
```

文件与 [fallbackPosts](src/content/fallback.ts) 都是公开内容。请勿将草稿提交到仓库。所有来源按日期倒序合并，保持网址唯一。文章列表可搜索正文并按标签筛选，Markdown 支持表格、目录、代码高亮和复制。外部图片以链接展示，原始 HTML 不执行。

## 维护网站

| 想修改的内容 | 对应文件 |
| --- | --- |
| 站点名称、导航、社交链接 | [site.ts](src/config/site.ts) |
| 个人介绍、显示名和头像 | [fallback.ts](src/content/fallback.ts)、[About 页面](src/app/about/page.tsx)、[avatar.png](public/avatar.png) |
| 项目列表 | [projects.ts](src/content/projects.ts) |
| 文章、项目和个人介绍的读取逻辑 | [api.ts](src/content/api.ts) |
| 标签筛选和全局样式 | [blog-list.tsx](src/components/blog-list.tsx)、[globals.css](src/app/globals.css) |

### 部署配置

本地默认使用 `http://localhost:3000`。如需测试其他域名，可将 [.env.example](.env.example) 复制为 `.env.local` 后修改。

构建时设置 `NEXT_PUBLIC_SITE_URL` 为公开站点地址。页面规范链接、分享卡片、RSS、站点地图和 robots.txt 共用这个值。站点名称与简介见 [site.ts](src/config/site.ts)。

### skelita.com 上线步骤

1. 在部署本仓库的 Vercel 项目中添加 `skelita.com` 和 `www.skelita.com`，将 www 设置为永久跳转到根域名。
2. 先备份 DNSPod 原有网站记录，按 Vercel 对该项目给出的值调整根域与 www，保留邮件和其他子域记录。按需完成归属验证。
3. 验证 HTTPS、主页和旧文章地址。检查 www 跳转保留原路径与查询参数。验证通过前继续使用现有生产地址。
4. 将 Vercel Production 的 `NEXT_PUBLIC_SITE_URL` 设为 `https://skelita.com` 并重新部署。执行下列检查，确认索引与订阅指向新域名。若切换失败，恢复原记录、生产变量并重新部署。

```bash
node scripts/check-site.mjs https://skelita.com
```

本地预演可以在构建时设置目标域名，启动生产服务器后运行 `node scripts/check-site.mjs http://localhost:3000 https://skelita.com`。该检查只读取本地服务器的响应。

## 开发计划

[个人网站第一阶段](openspec/changes/launch-personal-site/proposal.md) 覆盖个人主页、项目展示和域名接入。上线进度见[任务清单](openspec/changes/launch-personal-site/tasks.md)。

[从链接到技术文章](openspec/changes/add-url-to-article-publishing/proposal.md) 的实施与实际验收范围见[任务清单](openspec/changes/add-url-to-article-publishing/tasks.md)。

开发流程和提交前检查见[贡献指南](CONTRIBUTING.md)。

## 许可范围

本项目自有代码和配套技术文档采用 [MIT 许可证](LICENSE)。复用时请保留版权和许可声明。

个人文章、个人介绍、头像及其他个人素材不在上述授权范围内，未经许可请勿转载或复用。第三方资源和工具遵循各自的许可证。
