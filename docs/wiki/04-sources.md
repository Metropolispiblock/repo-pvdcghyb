# 04 · 信息源与协议

所有信息源被抽象为统一的 `SourceType`,在 `src/main/sources/index.ts` 注册。新增协议只需新增一个 provider 并登记到 `fetchFeed` / `SOURCE_TEMPLATES`,互不影响。

## 支持的源类型(SourceType)

| type | 名称 | 抓取方式 | 关键 config |
|------|------|----------|-------------|
| `rss` | RSS / Atom / RDF | 直接抓取 URL → `feedparser` | — |
| `jsonfeed` | JSON Feed 1.1 | 直接抓取 URL → `feedparser` | — |
| `hackernews` | Hacker News | Algolia API | `mode`(front_page/search)、`query`、`minPoints` |
| `reddit` | Reddit | `https://www.reddit.com/r/{sub}/.rss` | `subreddit` |
| `github` | GitHub | `https://github.com/{repo}/{kind}.atom` | `repo`、`kind`(releases/commits/tags) |
| `youtube` | YouTube | `.../feeds/videos.xml?channel_id=` | `channelId` |
| `mastodon` | Mastodon | 账号 / 标签的 RSS | url |
| `rsshub` | RSSHub | `{rsshubInstance}{route}` | `route` |
| `scraper` | 网页抓取 | Readability 全文 / 选择器 | 选择器等 |
| `jsonpoller` | 通用 JSON 轮询 | HTTP 拉取 + JSONPath 映射 | 字段映射 |
| `newssearch` | 关键词新闻 | Google News 检索 RSS | `query`、`lang`、`region` |

## URL 解析

`resolveFetchUrl(type, config, rawUrl, settings)` 根据类型把"逻辑配置"翻译成真正要抓取的 URL。例如:

- `github` + `{repo: 'microsoft/vscode', kind: 'releases'}` → `https://github.com/microsoft/vscode/releases.atom`
- `youtube` + `{channelId: 'UCxxxx'}` → `https://www.youtube.com/feeds/videos.xml?channel_id=UCxxxx`
- `rsshub` + `{route: '/github/issue/...'}` → `{rsshubInstance}/github/issue/...`
- `newssearch` + `{query: 'AI', lang: 'zh-CN', region: 'CN'}` → Google News 检索 RSS

`hackernews` / `scraper` / `jsonpoller` 有各自的专用 provider,不走通用 feed 抓取。

## 主动监听(Monitor)

`Monitor.type` 有两类:

- **`keyword`**:关键词监听,本质是定时执行的新闻检索。
- **`page`**:网页变更检测。抓取目标页(可选 CSS 选择器锁定区域)→ 计算内容哈希 → 与上次基线比对 → 变更则作为新条目回流到阅读列表。

监听由 `scheduler` 按各自 `interval`(分钟)调度。

## 添加源表单

`SOURCE_TEMPLATES` 为每种 `SourceType` 描述了表单元数据(`label` / `description` / `fields` / 是否需要 URL),渲染层 `AddFeedModal` 据此动态渲染对应的输入项。

## 扩展一个新 provider

1. 在 `src/main/sources/` 新增 `myprovider.ts`,导出 `fetch...(feed): Promise<ParsedFeed>`。
2. 在 `shared/types.ts` 的 `SourceType` 加上新类型。
3. 在 `sources/index.ts` 的 `fetchFeed` switch 中接上,并在 `SOURCE_TEMPLATES` 增加表单元数据。
4. (如需特殊 URL 拼接)在 `resolveFetchUrl` 增加分支。
