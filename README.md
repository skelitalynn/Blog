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
| `npm run test:ui` | 在本地生产构建上检查留言簿加载、审核隔离和 Studio 操作排版 |
| `npm run lint` | 运行 ESLint |
| `npm run build` | 构建生产版本 |
| `npm start` | 启动已构建的生产版本 |

首次运行界面测试前执行 `npx playwright install chromium --only-shell` 和 `npm run build`。测试自动启动本地服务并模拟留言簿与 Studio 接口，无需登录，无需配置线上存储。

## 私人写作工作台

首次使用时，在浏览器打开管理员生成的私人设置文件，点击链接并自选密码。链接有效期 7 天，设置成功后自动登录并作废链接。以后在 [Studio](https://skelita.com/studio) 输入密码即可。会话有效期 8 小时。「设置」底部的「账号」区提供「修改密码」和「退出登录」。验证当前密码并保存新密码后，其他会话立即失效。

本地初始化请在启动开发服务器前运行 `npm run studio:setup -- ../studio-local.html`。仅在已核对关联项目的受信环境里，使用 `vercel env run --environment production -- npm run studio:setup -- ../studio-private.html` 初始化生产环境。生成的文件必须保存在仓库外，不得分享。再次生成会替换未使用的链接。已设置密码后，初始化命令无法覆盖它。

1. 在写作设置里保存个人风格、Writing Skill 和参考文章。它们仅对作者可见。
2. 新建文章，输入公开的 ChatGPT、Claude 分享链接或网页地址。检查提取结果。需要登录、页面只提供占位符或站点拒绝访问时，可手动粘贴原文。
3. 点击「复制给 Codex」会复制包含写作资料的提示，仅在可信会话中使用。将完整 Markdown 通过「导入成稿」写入编辑器。也可直接手写。
4. 对照预览保存草稿。创建并选择私人文件夹，保存当前版本，再确认发布。文章网址后缀可选，留空时自动生成。请先核对正文中是否有私密信息。

在受信任的本项目 Codex 会话中，也可直接提供公开链接并要求写入私人草稿。仓库提供 [Codex 写作步骤](AGENTS.md) 和只支持读取写作资料、创建草稿的命令。工作区需有该项目的生产存储授权。只有作者可以在 Studio 确认发布。

### 文章与备份

在 Studio 的「已发布」中编辑文章，自动保存只更新私人修订。确认更新后原网址才会展示新版。撤回保留最新稿和原网址，删除会一起移除该文章的公开版与私人修订。选择目录后可重命名或删除空目录。正文支持粘贴、拖放静态 JPEG、PNG、WebP，单张不超过 3 MB 和 1600 万像素，服务器转为 WebP。撤回不会清除访客已经下载的副本。

在「设置 → 同步与备份」点击「导出备份」并确认，生成含私人资料的 ZIP，妥善保存在仓库外。包含旧文、仓库文章、公开版、私人稿、设置与托管图片，外链图片仅保留链接。使用 `npm run studio:storage -- verify /私有路径/backup.zip` 核对文件。解压后的 private/library.json 可在隔离目录作为旧版快照检查，勿将私人数据放入 public 或 content。

生产仅使用私有 Vercel Blob 的 Production 变量 `BLOB_READ_WRITE_TOKEN`。本地使用被 Git 忽略的 .studio 目录。新版按文章分开保存，通过小索引的条件写入切换版本。生产操作先检查 Vercel 关联项目和 Git 版本，确保所有写入端已经升级。切勿给预览环境接入生产数据。

- 受信任终端执行 `vercel env run --environment production -- npm run studio:storage -- status` 查看格式和冻结状态。本地演练用 `STUDIO_LOCAL=1 npm run studio:storage -- status`，不要连接生产存储。
- 将 status 换成 `migrate /仓库外私有目录/新文件.zip` 即冻结写入，导出并校验，首次升级也会在同一私有存储的 backups 路径保留原库快照，切换后保持只读。失败时检查状态和校验结果，使用新路径重复执行。验证公开索引、旧链接、登录与私有隔离后，执行 `resume`。
- 需要回退时先使用 `rollback /仓库外私有目录/另一新文件.zip`。旧版无法完整表达新版数据或容量不足时保持只读并修复。维护时使用 `clean /仓库外私有目录/新备份.zip` 在冻结并备份后回收超过七天且未引用的版本和图片。操作后检查并执行 `resume`。

### DeepSeek

在 Vercel Production 为 `DEEPSEEK_API_KEY` 设置敏感变量，设置 `STUDIO_AI_ENABLED=1` 后重新部署。可选 `DEEPSEEK_MODEL` 默认使用 `deepseek-flash`。密钥只在服务端使用，勿提交、粘贴到聊天或放在 NEXT_PUBLIC 变量中。关闭开关并重新部署可停用。

在编辑器核对公开链接和正文后，单独确认发送给 DeepSeek，可能产生费用。每次生成均需确认，十分钟后或修改内容后重新核对。候选稿可放弃或另存私人草稿，不自动发布。个人风格、Skill 与样文仅供本项目 Codex 使用。参考 [DeepSeek 对话接口](https://api-docs.deepseek.com/zh-cn/api/create-chat-completion)。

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

此目录中的 Markdown 文件和 Studio 已发布文章都会公开显示。请勿将草稿提交到仓库。所有来源按日期倒序合并，保持网址唯一。文章列表可搜索正文并按标签筛选，Markdown 支持表格、目录、代码高亮和复制。外部图片以链接展示，原始 HTML 不执行。

## 维护网站

| 想修改的内容 | 对应文件 |
| --- | --- |
| 站点名称、导航、社交链接 | [site.ts](src/config/site.ts) |
| 个人介绍、显示名和头像 | [fallback.ts](src/content/fallback.ts)、[About 页面](src/app/about/page.tsx)、[avatar.png](public/avatar.png) |
| 项目列表 | [projects.ts](src/content/projects.ts) |
| 文章、项目和个人介绍的读取逻辑 | [api.ts](src/content/api.ts) |
| 标签筛选和全局样式 | [blog-list.tsx](src/components/blog-list.tsx)、[globals.css](src/app/globals.css) |

### 桌宠和留言簿

从 About 页脚点击 Guestbook，或在公开页面右键或长按桌宠打开留言簿，轻点也可通过气泡进入。桌宠可在整个窗口活动。按住拖动后会留在松手处，再从这里继续走。关闭后刷新页面可恢复。作者在 Studio 侧栏点击「留言管理」即可审核、回复或删除留言，手机上先展开「目录」。回复不会自动通过审核，删除会同时移除回复。

每次打开留言簿都会读取最新公开列表，无需等待读取完成即可留言。同一页面在一分钟内重新打开时会先展示上一次的公开结果，随后按服务器响应更新。管理列表每次实时读取，审核、回复或删除成功后会清除本页的公开快照。

[苹果的人物档案和七个动作](docs/apple.md)记录了性格与触发方式。像素道具单独放在 [动作图层](src/components/pet/props.svg)。替换 [角色图集](public/pet/oc.webp) 时保留透明背景和等大方格。当前角色为红色短发、黑色外套和银色发夹造型。每格 128 × 128 像素，横向两帧，六行依次为待机、行走、睡觉、反馈、拖动和交互。尺寸比例、动作行号或播放周期改变时，修改 [图集配置](src/components/pet/sprite.ts)，每项为从零开始的行号和整轮毫秒数。新增动作时在 [桌宠组件](src/components/pet/pet.tsx) 中接入状态切换。

昵称可为空，最多 24 字，留言和回复最多 500 字。每个来源每分钟 1 条、每小时 5 条，10 分钟内相同留言去重，待审核上限 100 条。限频使用加盐摘要，写入时清除一小时前的限频记录。留言独立存入私有 guestbook 文件，不包含在文章备份内。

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

## Studio 工作台与 GitHub 同步

从导航的 Write 进入 Studio。侧栏支持拖动文章到文件夹，手机可在「···」里移动。新建文章可选空白或从链接写作。编辑时可选中文字排版，Ctrl 或 ⌘ 搭配 B、I、K、S 分别对应加粗、斜体、链接和保存。可切换整页预览。点发布或更新后选择目录、网址和标签，最后单独确认。

正文默认单栏即时排版。点击「＋ 插入」（手机上为「＋」）可选择代码块、公式块和表格等。也可以在空行输入 `/`，用中文或英文搜索，方向键选中后按回车插入，Esc 关闭。输入三个反引号或 `$$` 会自动补全代码块或公式块。代码块左上角可选语言、切换行号和复制。用 `$x^2$` 写行内公式。点击已渲染的公式、表格或 Mermaid 图表即可修改，移开光标后查看结果。点击「源码」可编辑完整 Markdown，模式切换保留撤销历史。

公式由 KaTeX 渲染，图表在隔离的浏览器窗口中使用本站提供的 Mermaid 脚本。开发和构建时从依赖复制脚本到 `public/studio-mermaid.min.js`。无法绘制的图表保留源码。

Studio 发布、确认更新、撤回或删除公开文章后，服务端将公开内容同步至 `skelitalynn/note` 的 `master` 分支。每次对照完整的公开文章集合，包含旧文和仓库 Markdown。草稿和设置操作不触发同步。手动重试入口在「设置 → GitHub → 同步」。主分支的 Vercel 生产构建成功后也会尝试同步，覆盖随代码维护的文章。预览环境不推送。

- 每篇文章对应 `blog/<slug>.md`。只写公开标题、日期、标签、站内网址和正文。托管图片使用 `blog/assets/` 下的相对路径，外链保持原样。
- `blog/.skelita.json` 记录受管理文件的 Git 对象 ID，请勿手改。仅移除清单内已下线的文章和没有公开引用的图片。Git 历史仍保留旧版。仓库内手动编辑过的受管文件可能导致冲突，先保存修改并还原受管版本，再重试。仓库内容不会反向发布。
- 在 GitHub 创建仅限 `skelitalynn/note` 的细粒度令牌，授予 Contents 读写权限。将它作为 Vercel 项目 blog 的 Production 敏感变量 `STUDIO_NOTE_TOKEN`，重新部署，再到 Studio「设置 → 同步与备份」查看目标目录、同步状态或手动同步。不要写入源码或 NEXT_PUBLIC 变量。未配置、权限不足或同步失败均不影响站内发布。
- 维护者可在已经核对项目与账号的受信任工作区运行 `vercel env run --environment production -- npm run studio:sync`。该命令通过本地 gh 会话提交，适用于初始化或补同步。CLI 和线上服务分别授权。
