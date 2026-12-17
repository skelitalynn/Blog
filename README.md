# Apple's Blog

这是一个最小化的个人博客项目：Next.js App Router + Tailwind CSS + 本地 TypeScript 内容文件。

当前没有 CMS、没有数据库、没有后端服务。项目内容主要维护在 `src/content/`，页面和路由主要维护在 `src/app/`。

## 需求与开发流程

本项目采用 [OpenSpec](https://github.com/Fission-AI/OpenSpec) 管理变更。先审阅提案、验收场景和设计，确认后再按任务清单实施，验收通过后归档。

**待审阅 · [URL-to-Article AI Publishing Workflow](openspec/changes/add-url-to-article-publishing/proposal.md)**
作者提交一个对话分享链接或网页链接，AI 按个人写作规范生成完整 Markdown 初稿。作者审阅、编辑、保存并选择自己的文件夹，只有亲自确认后才会发布到博客。此功能尚未实现。

可用 `npx --yes @fission-ai/openspec@2.4.1 validate add-url-to-article-publishing --strict` 校验该提案。

## 快速启动

```bash
npm install
npm run dev
```

打开 `http://localhost:3000`。根路径 `/` 会自动跳转到 `/about`。

常用命令：

```bash
npm run dev      # 本地开发
npm run build    # 生产构建
npm run start    # 启动生产构建后的服务
npm run lint     # ESLint 检查
```

## 整体架构

```text
src/app/              Next.js 路由和页面
  -> src/content/     本地内容数据和内容读取函数
  -> src/components/  页面复用 UI
  -> src/config/      站点级配置
public/               静态资源
```

数据流：

```text
页面 route
  -> 调用 src/content/api.ts
  -> 读取 src/content/fallback.ts 或 src/content/projects.ts
  -> 传给 src/components 里的 UI 组件渲染
```

## 根目录文件

`.env.example`

环境变量示例。目前只需要：

```bash
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

部署到正式域名时，把它改成你的域名，例如 `https://your-domain.com`。

`.env.local`

本机私有环境变量文件，不应该提交。你本地运行时会读取这里的值。

`.eslintrc.json`

ESLint 配置。当前继承 Next.js 推荐规则：`next/core-web-vitals` 和 `next/typescript`。

`.gitignore`

Git 忽略规则。用于排除 `node_modules/`、`.next/`、`.env*` 等生成文件或私密文件。

`next-env.d.ts`

Next.js 自动生成的 TypeScript 类型声明文件。不要手动改。

`next.config.mjs`

Next.js 配置文件。当前启用了：

- `typedRoutes`：Next 路由类型检查。
- `images.remotePatterns`：允许外部图片域名，目前只保留 `i.pravatar.cc`。

`package.json`

项目依赖和 npm scripts。当前核心依赖只有 `next`、`react`、`react-dom`。

`package-lock.json`

npm 锁文件，用来固定依赖版本。不要手动编辑，依赖变动时由 `npm install` 更新。

`postcss.config.mjs`

PostCSS 配置。Tailwind CSS 需要它参与样式编译。

`tailwind.config.ts`

Tailwind CSS 配置。这里定义扫描路径、颜色 token、字体 token 等。

`tsconfig.json`

TypeScript 配置。这里设置严格模式、Next 插件，以及 `@/* -> ./src/*` 路径别名。

`tsconfig.tsbuildinfo`

TypeScript 增量编译缓存文件。由 TypeScript 生成，不需要手动改。

`README.md`

当前这个文档。用于记录项目架构、文件职责和修改入口。

## `src/app/` 路由层

`src/app/layout.tsx`

全站根布局。负责全局 metadata、`SiteHeader`、页面最大宽度、基础布局，以及引入 `globals.css`。

浏览器 tab 标题的后缀规则也在这里：

```ts
template: `%s | ${siteConfig.name}`
```

`src/app/page.tsx`

首页 `/`。当前逻辑是直接重定向到 `/about`。

`src/app/about/page.tsx`

About 页面，对应路由 `/about`。负责展示页面标题、头像、简介、段落和社交链接。

About 文案不建议写在这里，应该改 `src/content/fallback.ts` 里的 `fallbackSiteSettings`。

`src/app/blog/page.tsx`

文章列表页，对应路由 `/blog`。负责读取所有文章并传给 `BlogList` 渲染。

`src/app/blog/[slug]/page.tsx`

文章详情页，对应路由 `/blog/文章-slug`。负责根据 slug 读取文章、生成静态文章路径、生成文章 metadata、渲染正文、标签和上一篇/下一篇导航。

`src/app/projects/page.tsx`

Projects 页面，对应路由 `/projects`。负责读取 `src/content/projects.ts` 并渲染项目卡片列表。

`src/app/rss.xml/route.ts`

RSS feed 路由，对应 `/rss.xml`。负责读取所有文章并拼出 RSS XML。

`src/app/sitemap.ts`

站点地图。负责生成 `/about`、`/blog`、`/projects` 和每篇文章的 `/blog/[slug]`。

`src/app/globals.css`

全局样式。负责引入 Tailwind、定义颜色变量、定义浅色/深色主题、定义字体栈和 body 基础样式。

`src/app/favicon.ico`

浏览器标签页图标。

## `src/content/` 内容层

`src/content/api.ts`

内容读取接口。页面应该通过这里读取内容，不要直接跨层 import 具体数据文件。

当前提供：

- `getAllPosts()`
- `getPostBySlug(slug)`
- `getAllPostSlugs()`
- `getSiteSettings()`

以后如果重新接 CMS，优先改这里，让页面代码保持不变。

`src/content/fallback.ts`

本地静态内容主文件。负责维护：

- `fallbackPosts`：博客文章列表。
- `fallbackSiteSettings`：About 页面和站点设置内容。

常见修改入口：改 About 简介、改 About 段落、新增文章、修改文章正文。

`src/content/projects.ts`

Projects 页面内容。负责维护项目列表：项目名、年份、简介和技术栈。

`src/content/types.ts`

内容类型定义。当前包括 `Post`、`SiteSettings`、`Project`。当你给文章、About、Projects 增加新字段时，优先同步更新这里。

## `src/components/` UI 组件层

`src/components/site-header.tsx`

顶部导航栏。负责展示站点名、渲染 `siteConfig.nav` 里的导航项，并根据当前路径高亮 active nav。

导航项不要在这里硬编码，应该改 `src/config/site.ts`。

`src/components/blog-list.tsx`

文章列表组件。负责根据文章 tags 自动生成筛选按钮、管理当前选中的 tag、渲染文章卡片。这是 client component，因为它用了 `useState` 和 `useMemo`。

`src/components/page-intro.tsx`

通用页面开头组件。现在 Projects 页在用它。负责渲染 eyebrow、小标题、页面主标题和页面描述。

`src/components/site-footer.tsx`

页脚组件。当前文件存在，但没有被 `src/app/layout.tsx` 使用。后续如果想加全站 footer，可以在 `layout.tsx` 里引入它。

## `src/config/` 配置层

`src/config/site.ts`

站点外壳配置。负责：

- `name`：站点名，也会用于浏览器 tab 标题后缀。
- `title`：默认站点标题。
- `description`：默认站点描述。
- `links`：GitHub / X / Email / RSS。
- `nav`：顶部导航项。

常见修改入口：改浏览器 tab 后缀、改导航、改社交链接。

## `public/` 静态资源

`public/avatar.png`

About 页面头像。由 `src/app/about/page.tsx` 读取。

`public/file.svg`

Next.js 初始化模板带的默认 SVG。当前页面未使用。

`public/globe.svg`

Next.js 初始化模板带的默认 SVG。当前页面未使用。

`public/next.svg`

Next.js 初始化模板带的默认 SVG。当前页面未使用。

`public/vercel.svg`

Next.js 初始化模板带的默认 SVG。当前页面未使用。

`public/window.svg`

Next.js 初始化模板带的默认 SVG。当前页面未使用。

## 生成目录和本地目录

`.next/`

Next.js 生成目录。运行 `npm run dev` 或 `npm run build` 后产生，不要手动维护。

`node_modules/`

npm 依赖目录。由 `npm install` 生成，不要提交。

`.git/`

Git 仓库元数据目录，不要手动改。

`.agents/`

本地 agent 工具目录，不属于网站运行代码。

## 常见修改位置

改站点名：`src/config/site.ts`

改 About 页面显示名：`src/app/about/page.tsx`

改 About 页面简介和段落：`src/content/fallback.ts`

改头像：替换 `public/avatar.png`

改导航：`src/config/site.ts`

新增文章：`src/content/fallback.ts`

新增项目：`src/content/projects.ts`

改全局样式：`src/app/globals.css` 和 `tailwind.config.ts`

改 SEO / 浏览器标题规则：单个页面改对应的 `src/app/**/page.tsx`，全站标题模板改 `src/app/layout.tsx`
