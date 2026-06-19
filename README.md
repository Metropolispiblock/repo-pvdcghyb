# 知枢 ConsultHub

跨平台(Windows / macOS / Linux)桌面资讯聚合阅读器:把**被动订阅**、**主动监听**、**AI 定时上网搜索总结**三股信息流合一,统一抓取、去重聚类、AI 总结与排序,提供键盘驱动的高密度阅读体验。

- 多协议信息源:RSS / Atom / JSON Feed、Hacker News、Reddit、GitHub、YouTube、Mastodon、RSSHub、通用 JSON 轮询、关键词新闻检索、网页变更监听。
- AI(DeepSeek):单篇总结、聚类去重、每日/主题简报、事件时间线、翻译、重要性排序、RAG 问答。
- 本地优先:SQLite + FTS5 全文检索;语义检索用离线嵌入模型,数据不外发。
- 高密度阅读:三栏布局、四档密度视图、vim 式键盘流、命令面板(Ctrl+K)。

技术栈:Electron 39 · React 19 · TypeScript · Tailwind CSS v4 · Zustand · better-sqlite3。

## 界面截图

**三栏高密度阅读 + AI 总结**:左侧订阅源/工作台,中间多密度文章列表,右侧阅读器与 AI 摘要卡(一句话总结、要点、实体标签)。

![三栏阅读与 AI 总结](docs/screenshots/main.png)

**多协议添加订阅源 + 自动发现**:支持 RSS/Atom、JSON Feed、Hacker News、Reddit、GitHub、YouTube、Mastodon、RSSHub、通用 JSON;贴站点首页即可自动发现 feed。

![添加订阅源与自动发现](docs/screenshots/add-feed.png)

**命令面板(Ctrl+K)**:键盘驱动,快速触发刷新、生成简报、聚类去重、AI 重要性排序、事件时间线、AI 对话等。

![命令面板](docs/screenshots/command-palette.png)

## 文档 / Wiki

完整文档见 [`docs/wiki`](docs/wiki/README.md):

- [项目概述](docs/wiki/01-overview.md) · [架构设计](docs/wiki/02-architecture.md) · [功能清单](docs/wiki/03-features.md)
- [信息源与协议](docs/wiki/04-sources.md) · [AI 能力](docs/wiki/05-ai.md) · [数据库结构](docs/wiki/06-database.md)
- [设置说明](docs/wiki/07-settings.md) · [快捷键与命令面板](docs/wiki/08-shortcuts.md) · [开发指南](docs/wiki/09-development.md)

## 快速开始

```bash
npm install      # 安装依赖(会针对 Electron 重建 better-sqlite3)
npm run dev      # 开发模式
```

启动后:设置 → AI 与模型 填入 DeepSeek API Key → 测试连接 → 添加订阅源(可贴站点首页自动发现)或导入 OPML。

## 构建

```bash
npm run build         # 类型检查 + 构建
npm run build:win     # 打包 Windows
npm run build:mac     # 打包 macOS
npm run build:linux   # 打包 Linux
```

## 提交前检查

```bash
npm run typecheck && npm run lint && npm run build
```

> 安全提示:DeepSeek API Key 等密钥仅保存在本地设置中,不会写入代码或提交到仓库。

## 推荐 IDE

[VSCode](https://code.visualstudio.com/) + [ESLint](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint) + [Prettier](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode)
