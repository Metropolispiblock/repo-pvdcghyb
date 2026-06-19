# 02 · 架构设计

## 进程模型

Electron 三层结构:

```
┌─────────────────────────────────────────────────────────┐
│  Renderer (React 19 + Zustand)  src/renderer             │
│  三栏 UI、命令面板、设置、各工作台面板                    │
└───────────────▲───────────────────────────┬─────────────┘
                │ window.api (类型安全桥)     │ onEvent 推送
┌───────────────┴───────────────────────────▼─────────────┐
│  Preload  src/preload/index.ts                           │
│  contextBridge 暴露 ConsultHubAPI,封装 ipcRenderer       │
└───────────────▲───────────────────────────┬─────────────┘
                │ ipcMain.handle             │ webContents.send
┌───────────────┴───────────────────────────▼─────────────┐
│  Main (Node)  src/main                                    │
│  SQLite · 抓取/解析 · 多源 provider · AI · 调度 · IPC     │
└──────────────────────────────────────────────────────────┘
```

- **Renderer** 不直接访问 Node / 文件系统,所有能力通过 `window.api`(由 preload 注入)调用。
- **Preload** 用 `contextBridge` 暴露强类型的 `ConsultHubAPI`,并提供 `onEvent` 订阅主进程推送的事件。
- **Main** 持有数据库、网络、AI 客户端与定时调度,所有副作用集中在此。

## 目录结构

```
src/
├─ shared/types.ts        # 主/渲染共享的领域类型与 IPC 接口契约、DEFAULT_SETTINGS
├─ main/                  # 主进程
│  ├─ index.ts            # 应用入口:窗口、生命周期、单实例、开机自启
│  ├─ db.ts               # SQLite 初始化与表迁移(WAL、FTS5、触发器)
│  ├─ ipc.ts              # 注册所有 ipcMain.handle 通道
│  ├─ settings.ts         # 设置读写(settings 表)
│  ├─ feeds.ts            # 订阅 CRUD、OPML 导入导出、文章入库
│  ├─ pipeline.ts         # 抓取→解析→去重→规则→(可选)总结 的处理管线
│  ├─ scheduler.ts        # 定时抓取、监听、AI 任务、保留期清理、通知
│  ├─ net.ts              # HTTP 抓取(超时、UA、代理)
│  ├─ util.ts             # 哈希、清洗、工具函数
│  ├─ ai/
│  │  ├─ deepseek.ts      # DeepSeek(OpenAI 兼容)客户端:总结/聚类/简报/时间线/对话/排序
│  │  └─ embeddings.ts    # 本地嵌入模型、向量检索
│  └─ sources/            # 信息源 provider
│     ├─ index.ts         # SourceType 注册、resolveFetchUrl、fetchFeed、SOURCE_TEMPLATES
│     ├─ feedparser.ts    # RSS/Atom/RDF/JSONFeed 解析
│     ├─ hackernews.ts    # Hacker News(Algolia API)
│     ├─ jsonpoller.ts    # 通用 HTTP/JSON 轮询(JSONPath 映射)
│     └─ scraper.ts       # Feed 自动发现、Readability 全文、网页抓取
├─ preload/               # contextBridge 桥
└─ renderer/              # React 前端
   └─ src/
      ├─ App.tsx          # 布局、全局快捷键(Ctrl+K)
      ├─ store.ts         # Zustand 全局状态与所有 api 调用
      ├─ styles.ts        # 设计令牌/工具类常量
      ├─ assets/main.css  # 设计系统(CSS 变量、主题)
      └─ components/      # 各 UI 组件(见下)
```

## 渲染层组件

| 组件 | 职责 |
|------|------|
| `Sidebar` | 工作台入口、订阅源/文件夹树、未读计数 |
| `TopBar` | 视图分段、搜索框(关键词/语义)、刷新、AI 对话、设置入口 |
| `ArticleList` | 四档密度列表、键盘导航(j/k/m/s/o)、滚动即已读 |
| `Reader` | 文章正文、AI 总结卡(TL;DR/要点/实体/标签)、划词高亮、翻译、全文 |
| `CommandPalette` | Ctrl+K 命令面板,聚合所有动作与跳转 |
| `AddFeedModal` | 按 provider 模板渲染的"添加订阅源"表单 |
| `SettingsPanel` | 用户设置 + 系统设置 |
| `MonitorPanel` | 关键词监听 / 网页变更监听管理 |
| `AITaskPanel` | AI 定时任务管理 |
| `BriefingPanel` | 简报库:阅读、复制、导出 MD、删除 |
| `RulePanel` | 规则引擎(自动标记/打标/静音) |
| `AIChat` | 与你的资讯库对话(可接入向量检索 RAG) |
| `Toasts` | 全局轻提示 |

## 数据流

1. **抓取**:`scheduler` 定时触发 → `pipeline` 对每个 `feed` 调 `sources.fetchFeed` → 解析为统一条目 → 去重(`UNIQUE(feed_id, guid)` + `content_hash`)→ 跑规则 → 入库 → 可选 AI 总结 / 写入 FTS5 与 embeddings。
2. **事件推送**:入库后主进程通过 `onEvent`(`articles-updated`、`fetch-progress`、`briefing-created`、`toast` 等)通知渲染层刷新。
3. **读取**:渲染层 `store` 调用 `api.articles.query(ArticleQuery)`,支持 view / feed / folder / tag / cluster / search / semantic / sort 等过滤。

## IPC 接口契约

主/渲染之间的全部接口由 `src/shared/types.ts` 的 `ConsultHubAPI` 单一定义,分组包括:`settings` `folders` `feeds` `articles` `tags` `ai` `rules` `monitors` `aiTasks` `briefings` `highlights`,以及 `stats` / `openExternal` / `onEvent`。preload 与 main 两端都依此类型实现,保证端到端类型安全。
