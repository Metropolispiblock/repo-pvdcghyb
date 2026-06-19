# 知枢 ConsultHub · 项目 Wiki

知枢 ConsultHub 是一款跨平台(Windows / macOS / Linux)桌面资讯聚合阅读器,把**被动订阅**、**主动监听**、**AI 定时上网搜索总结**三股信息流合一,统一抓取、去重聚类、AI 总结与排序,提供键盘驱动的高密度阅读体验。

> 本 Wiki 面向开发者与进阶用户,描述产品定位、技术架构、功能、数据结构与开发方式。

## 目录

| 文档 | 内容 |
|------|------|
| [01 · 项目概述](01-overview.md) | 产品定位、目标用户、核心理念 |
| [02 · 架构设计](02-architecture.md) | 进程模型、目录结构、数据流、IPC |
| [03 · 功能清单](03-features.md) | P0–P3 功能与实现状态 |
| [04 · 信息源与协议](04-sources.md) | 支持的源类型、抓取与扩展机制 |
| [05 · AI 能力](05-ai.md) | 总结、聚类、简报、语义检索、RAG |
| [06 · 数据库结构](06-database.md) | SQLite 表结构与 FTS5 |
| [07 · 设置说明](07-settings.md) | 用户设置与系统设置全量参考 |
| [08 · 快捷键与命令面板](08-shortcuts.md) | 键盘操作与 Ctrl+K 命令 |
| [09 · 开发指南](09-development.md) | 安装、运行、构建、代码规范 |

## 技术栈速览

- **框架**:Electron 39 + electron-vite
- **前端**:React 19 + TypeScript + Tailwind CSS v4 + Zustand
- **本地存储**:SQLite(better-sqlite3,WAL)+ FTS5 全文检索
- **AI**:DeepSeek(OpenAI 兼容接口,`deepseek-chat`)
- **离线嵌入**:`@huggingface/transformers`(本地向量,用于语义检索 / RAG)
- **图标**:Remix Icon(纯字体图标,无 emoji)

## 设计原则

- UI 全程**仅使用字体图标**,不使用 emoji 表情。
- 颜色等样式**零硬编码**,统一走 CSS 变量(明 / 暗 / 护眼三主题)。
- API Key 等密钥**不入库到代码**,仅保存在本地设置中,运行时使用。
