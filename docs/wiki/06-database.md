# 06 · 数据库结构

本地 SQLite(better-sqlite3,WAL 模式),库与表在首次启动时由 `src/main/db.ts` 的 `migrate()` 用 `CREATE TABLE IF NOT EXISTS` 幂等创建。

## 表一览

| 表 | 说明 | 关键字段 |
|----|------|----------|
| `settings` | 键值设置 | `key` PK, `value`(JSON 字符串) |
| `folders` | 订阅分组 | `id`, `name`, `position` |
| `feeds` | 订阅源 | `id`, `title`, `url`, `type`, `config`(JSON), `folder_id`, `fetch_interval`, `last_status`, `muted`, `auto_summarize` |
| `articles` | 文章 | `id`, `feed_id`, `guid`, `url`, `title`, `content`, `snippet`, `published_at`, `read`, `starred`, `saved`, `archived`, `cluster_id`, `importance`, `content_hash`;`UNIQUE(feed_id, guid)` |
| `article_ai` | 单篇 AI 结果 | `article_id` PK, `tldr`, `bullets`(JSON), `entities`(JSON), `tags`(JSON), `sentiment`, `translated`(JSON map), `model` |
| `tags` / `article_tags` | 标签与多对多关联 | — |
| `rules` | 规则引擎 | `field`, `op`, `value`, `action`, `action_value`, `enabled`, `position` |
| `monitors` | 监听任务 | `type`(keyword/page), `config`(JSON), `interval`, `last_run_at`, `last_status` |
| `ai_tasks` | AI 定时任务 | `type`(news_brief/topic_digest), `query`, `interval_minutes`, `model` |
| `briefings` | 简报库 | `task_id`, `title`, `content`, `range_label` |
| `highlights` | 划词高亮批注 | `article_id`, `text`, `note` |
| `embeddings` | 本地向量 | `article_id` PK, `dim`, `vector`(BLOB) |
| `articles_fts` | FTS5 虚拟表 | `title, content, author`,`content='articles'`,`tokenize='unicode61'` |
| `clusters` | 聚类 | 聚类元数据 |

## 索引

```
idx_articles_feed       ON articles(feed_id)
idx_articles_published  ON articles(published_at)
idx_articles_read       ON articles(read)
idx_articles_hash       ON articles(content_hash)
```

## 全文检索(FTS5)

`articles_fts` 为外部内容表(external content),通过触发器与 `articles` 同步:

- `articles_ai_ins`:INSERT 文章后写入 FTS。
- `articles_ai_del` / 更新触发器:删除 / 变更时同步 FTS,避免脏索引。

关键词搜索走 FTS5;语义搜索走 `embeddings` 表的向量相似度(见 [05 · AI 能力](05-ai.md))。

## 去重策略

- 主键级:`articles UNIQUE(feed_id, guid)` 防止同源重复。
- 内容级:`content_hash`(配合 `idx_articles_hash`)用于网页变更检测的基线比对与跨源近重判定。

## 级联删除

`feeds` 删除会级联清除其 `articles`;`articles` 删除会级联清除其 `article_ai` / `article_tags` / `highlights` / `embeddings`,保证无悬挂数据。
