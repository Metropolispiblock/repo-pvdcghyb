# 07 · 设置说明

设置由 `AppSettings` 定义(`src/shared/types.ts`),默认值见 `DEFAULT_SETTINGS`,持久化在 `settings` 表。通过 `api.settings.get()` / `api.settings.set(patch)` 读写,渲染层在 `SettingsPanel` 中分组展示。

## AI 与模型

| 键 | 默认 | 说明 |
|----|------|------|
| `deepseekApiKey` | `''` | DeepSeek API Key(仅本地保存,不入代码库) |
| `deepseekBaseUrl` | `https://api.deepseek.com` | OpenAI 兼容接口地址 |
| `aiModel` | `deepseek-chat` | 生成模型 |
| `summaryLanguage` | 中文 | 总结输出语言 |
| `summaryStyle` | `bullets` | 总结风格:`concise` / `detailed` / `bullets` |
| `autoSummarize` | `false` | 抓取后自动总结(可被单源 `auto_summarize` 覆盖) |
| `translateTargetLang` | 中文 | 翻译目标语言 |
| `embeddingsEnabled` | `false` | 启用本地语义索引(向量检索 / RAG) |

## 抓取与系统

| 键 | 默认 | 说明 |
|----|------|------|
| `globalFetchInterval` | `30` | 全局抓取间隔(分钟) |
| `fetchConcurrency` | `4` | 并发抓取数 |
| `requestTimeout` | `20` | 请求超时(秒) |
| `userAgent` | ConsultHub UA | 抓取使用的 User-Agent |
| `proxyUrl` | `''` | 代理地址(可选) |
| `rsshubInstance` | `https://rsshub.app` | RSSHub 实例 |
| `retentionDays` | `0` | 保留天数,0 = 永久保留;>0 时定时清理过期的已读且未收藏文章 |

## 外观与阅读

| 键 | 默认 | 说明 |
|----|------|------|
| `theme` | `system` | 主题:`light` / `dark` / `sepia` / `system` |
| `fontSize` | `16` | 阅读字号 |
| `lineWidth` | `720` | 阅读行宽(px) |
| `density` | `cozy` | 列表密度:`comfortable` / `compact` / `cozy` |
| `defaultView` | `list` | 默认视图:`list` / `cards` / `magazine` / `titles` |
| `markReadOnScroll` | `false` | 滚动即标记已读 |
| `markReadOnOpen` | `true` | 打开后自动标记已读 |
| `autoAdvance` | `false` | 读完(按 `m`)自动跳到下一篇 |
| `showRead` | `true` | 列表是否显示已读文章 |
| `uiLanguage` | `zh` | 界面语言:`zh` / `en` |

## 通知与启动

| 键 | 默认 | 说明 |
|----|------|------|
| `notifications` | `true` | 桌面通知(新文章 / 新简报) |
| `launchOnStartup` | `false` | 开机自启 |
| `minimizeToTray` | `false` | 最小化到托盘 |

> 安全提示:`deepseekApiKey` 等密钥只保存在本地设置中,不会写入代码或提交到仓库。
