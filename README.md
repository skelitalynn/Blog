# Apple's Blog

这是一个最小化的本地内容博客：Next.js App Router + Tailwind CSS + 静态 TypeScript 内容文件。

当前 source of truth 是 `src/`。Sanity Studio、draft mode、旧静态原型和独立 Studio 实验目录已经从运行路径中移除。

## 启动

```bash
npm install
npm run dev
```

打开 `http://localhost:3000`。首页会跳转到 `/about`。

常用命令：

```bash
npm run dev
npm run build
npm run lint
```

## 当前架构

```text
src/app routes
  -> src/content/api.ts
       -> src/content/fallback.ts
       -> src/content/projects.ts
       -> src/content/types.ts
  -> src/components/*
  -> src/config/site.ts
  -> public/*
```

## 目录说明

`src/app/`

Next.js App Router 路由。页面、RSS、sitemap 都在这里。路由读取内容时只从 `@/content/api` 取数据。

`src/content/`

内容 Module。现在没有 CMS，所有文章和项目内容都在这里维护。

- `api.ts`：页面读取内容的唯一 Interface。
- `fallback.ts`：博客文章和 About 页面默认内容。
- `projects.ts`：Projects 页面内容。
- `types.ts`：`Post`、`Project`、`SiteSettings` 等类型。

`src/components/`

可复用 UI Module，例如站点导航、文章列表、搜索框。

`src/config/site.ts`

站点壳配置：站点名、描述、导航、社交链接、RSS 链接。不要把文章正文放这里。

`public/`

静态资源，例如 `avatar.png`。

## 修改指南

- 改文章：编辑 `src/content/fallback.ts`。
- 改 About 页面文案：编辑 `fallbackSiteSettings`，位置同样在 `src/content/fallback.ts`。
- 改项目列表：编辑 `src/content/projects.ts`。
- 改导航、站点名、社交链接：编辑 `src/config/site.ts`。
- 改页面布局：编辑 `src/app/...`。
- 改复用 UI：编辑 `src/components/...`。

## 环境变量

`.env.example` 只保留本地开发和部署需要的变量：

```bash
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_GITHUB_USERNAME=
```

部署到新域名时，把 `NEXT_PUBLIC_SITE_URL` 设置成你的正式域名，例如 `https://example.com`。你现有 `.env.local` 里如果还有 Sanity 相关变量，可以删除；当前代码不会再读取它们。

## 已移除的旧内容

为了让项目最简，已移除：

- Sanity Studio 和 Sanity schema/client。
- `/studio` 路由。
- draft mode API。
- PortableText 渲染。
- 旧的 `html/` 静态原型目录。
- 旧的根目录 `sanity/` 目录。
- 独立的 `skelitablog/` Studio 实验目录。

后续如果重新接 CMS，建议作为一个新的 Adapter 加在 `src/content/api.ts` 后面，不要让页面直接依赖 CMS SDK。