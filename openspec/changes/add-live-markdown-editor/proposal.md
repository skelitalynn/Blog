# Proposal
## Why
技术文章经常混排代码、公式和图表。作者需要在正文中直接看到排版，并随时能修改原始 Markdown。
## What Changes
- 限制即时排版的计算范围，减少长文输入和移动光标时的重复工作，保持现有交互。
- Studio 默认即时编辑，采用单栏，保留源码、预览和既有草稿流程。
- 提供点击插入和斜杠菜单、选区工具、代码语言与行号控制，以及可回到源码的数学公式、表格和图表。
- 预览与公开文章共用公式和图表渲染，私稿不发往第三方。
## Capabilities
### New Capabilities
- `live-markdown-editor`：面向技术文章的即时编辑与渲染。
### Modified Capabilities
无。
## Impact
影响 Studio 编辑区、Markdown 展示、图片引用解析和前端依赖。存储、同步协议和公开路径保持原样。
