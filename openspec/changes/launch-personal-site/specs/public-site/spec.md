# Spec Delta

## Purpose

让访客从同一个人网站发现作者、项目和文章，并使搜索引擎、分享预览和订阅阅读器在域名切换前后都能获得一致的公开地址。

## ADDED Requirements

### Requirement: 个人主页与真实作品
公开站点 SHALL 保留现有导航并提供作者简介、项目源码、近期文章与订阅入口。

#### Scenario: 从主页进入作品与文章
- **WHEN** 访客打开根路径
- **THEN** 访客到达 About，可进入精选项目、最近三篇文章及 RSS，Projects 提供真实仓库链接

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
