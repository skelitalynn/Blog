# 0xApple's Blog

[访问博客](https://skelitablog.vercel.app/) · [文章](https://skelitablog.vercel.app/blog) · [项目](https://skelitablog.vercel.app/projects) · [RSS](https://skelitablog.vercel.app/rss.xml) · [MIT 许可证](LICENSE)

我的个人网站，用来写技术文章、记录学习过程和展示项目。网站采用 Next.js 14 App Router、React 18、TypeScript 和 Tailwind CSS。文章和项目信息随代码一起维护，本地运行无需数据库或 CMS。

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
| `npm run lint` | 运行 ESLint |
| `npm run build` | 构建生产版本 |
| `npm start` | 启动已构建的生产版本 |

## 写一篇文章

1. 在 [fallbackPosts](src/content/fallback.ts) 数组开头添加一篇文章，参考现有条目和 [Post 类型](src/content/types.ts)。
2. 填写唯一的 `slug`、标题、摘要、日期和标签。正文 `content` 是字符串数组，每个元素渲染为一个段落。阅读时长 `readTime` 可选。
3. 访问 `/blog/<slug>` 检查正文，再到 `/blog` 核对标签和顺序。列表沿用数组顺序。

**发布前注意**：数组中的文章都会进入公开列表、RSS 和站点地图。请将未发布草稿保存在仓库外。已发布文章的 `slug` 决定其网址，修改后旧链接会失效。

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

[从链接到技术文章](openspec/changes/add-url-to-article-publishing/proposal.md) 是待审阅的 OpenSpec 提案。计划支持从 ChatGPT、Claude 分享链接或普通网页生成 Markdown 初稿，由作者编辑、选择文件夹并确认发布。当前版本尚未提供此功能。

开发流程和提交前检查见[贡献指南](CONTRIBUTING.md)。

## 许可范围

本项目自有代码和配套技术文档采用 [MIT 许可证](LICENSE)。复用时请保留版权和许可声明。

个人文章、个人介绍、头像及其他个人素材不在上述授权范围内，未经许可请勿转载或复用。第三方资源和工具遵循各自的许可证。
