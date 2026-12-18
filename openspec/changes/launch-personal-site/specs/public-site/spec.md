# Spec Delta

## Purpose

让访客从同一个人网站发现作者、项目和文章，并使搜索引擎、分享预览和订阅阅读器在域名切换前后都能获得一致的公开地址。

## ADDED Requirements

### Requirement: 个人主页与真实作品
公开站点 SHALL 保留现有导航并提供作者简介、项目源码、近期文章与订阅入口。

#### Scenario: 从主页进入作品与文章
- **WHEN** 访客打开根路径
- **THEN** 访客到达 About，可进入精选项目、最近三篇文章及 RSS，Projects 提供真实仓库链接

#### Scenario: 浏览首页项目
- **WHEN** 访客在桌面或手机打开 About
- **THEN** Projects 在 Writing 上方，每个项目独占一行，圆角白底黑字手写项目名图片右侧展示一至两句简介，项目可访问仓库，Writing 仅展示最近三个公开条目

### Requirement: 公开地址一致
站点 SHALL 为每个公开内容页面生成对应的规范链接和分享信息，并使用同一站点地址生成 RSS 和站点地图。

#### Scenario: 订阅与索引
- **WHEN** 设置生产站点地址并构建
- **THEN** 文章规范链接、分享地址、RSS 条目和站点地图指向同一篇文章

#### Scenario: 正式域名上线
- **WHEN** 访问 www.skelita.com 下的文章
- **THEN** HTTPS 永久跳转到 skelita.com 的对应路径，保留查询参数

### Requirement: 旧文章兼容
站点 SHALL 保留文章的段落顺序、筛选能力和原有详情链接。

#### Scenario: 按标签浏览
- **WHEN** 访客选择标签并打开匹配的旧文章
- **THEN** 正文段落和前后篇导航仍然可用

### Requirement: 精简公开页面与写作入口

站点 SHALL 在桌面与手机导航中常驻「Write」，保留作者登录保护。公开页面直接呈现项目和文章，省略重复说明用途的文案。

#### Scenario: 进入写作空间
- **WHEN** 未登录访客从任一公开页选择「Write」
- **THEN** 打开 /studio 密码登录页，不显示私人稿件或编辑控件

#### Scenario: 浏览与查找
- **WHEN** 访客打开 Projects 或 Posts
- **THEN** 项目直接链接仓库，文章按年份列出标题与日期，Posts 支持通过 Search 或 Ctrl/⌘ + K 打开搜索和标签筛选

### Requirement: 自适应宽度与站点图标
站点 SHALL 根据浏览器可用宽度调整版心，控制长文行宽，并将作者头像用作浏览器图标。

#### Scenario: 调整浏览器宽度
- **WHEN** 访客缩放桌面窗口或切换到手机
- **THEN** 首页、项目和文章列表平滑伸缩，文章与编辑区有独立上限，手机无页面横向溢出

#### Scenario: 浏览器识别站点
- **WHEN** 浏览器请求页面声明的图标或 /favicon.ico
- **THEN** 各尺寸均显示 About 页的圆形头像，四角透明，苹果主体完整、等比放大并居中，不添加任何描边或装饰

### Requirement: 前台管理与筛选项目
站点 SHALL 在 Projects 与 About 复用细笔手写字图和右侧简介，只有已登录作者能修改项目。

#### Scenario: 编辑与筛选
- **WHEN** 作者通过加号添加带标签的项目或编辑已有项目
- **THEN** 保存后刷新可见，访客可按标签筛选及恢复全部，未登录者不能写入

#### Scenario: 精选和删除
- **WHEN** 作者在 About 选择三个项目，或从 Projects 确认移除项目
- **THEN** 按选择顺序展示三项，删除后顺延补位，不足三项时展示所有剩余项目，远程仓库不受影响

#### Scenario: 文章搜索对齐
- **WHEN** 桌面或手机打开 Posts 并切换搜索
- **THEN** Search 与 Close 位于标题行右边，与 Posts 共用文字基线，图标与按钮文字垂直居中

### Requirement: 项目管理按钮首屏显示
About 和 Projects SHALL 由服务端判断是否展示管理入口，无需挂载后请求权限。

#### Scenario: 作者切换页面
- **WHEN** 作者登录或以已有会话进入工作台后访问项目页面
- **THEN** 首屏 HTML 包含对应管理入口，页面切换时不再延迟插入按钮

#### Scenario: 访客和退出
- **WHEN** 访客未登录、显示标记过期或作者已退出
- **THEN** 首屏不包含管理入口，所有写操作仍独立验证 Studio 登录凭据
