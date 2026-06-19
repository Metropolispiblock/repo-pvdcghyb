import { app } from 'electron'
import { join } from 'path'
import Database from 'better-sqlite3'
import { LEGACY_SOURCE_TYPES, normalizeSourceType } from '../shared/types'

let db: Database.Database | null = null

export function getDb(): Database.Database {
  if (!db) {
    const dir = app.getPath('userData')
    const file = join(dir, 'consulthub.db')
    db = new Database(file)
    db.pragma('journal_mode = WAL')
    db.pragma('foreign_keys = ON')
    migrate(db)
    migrateLegacySourceTypes(db)
  }
  return db
}

// One-time, idempotent migration of pre-merge source types (rss/github/…) to the
// new protocol types (feed/api/web/…), injecting `config.provider` so existing
// subscriptions keep fetching correctly.
function migrateLegacySourceTypes(d: Database.Database): void {
  const placeholders = LEGACY_SOURCE_TYPES.map(() => '?').join(',')
  const rows = d
    .prepare(`SELECT id, type, config FROM feeds WHERE type IN (${placeholders})`)
    .all(...LEGACY_SOURCE_TYPES) as { id: number; type: string; config: string }[]
  if (rows.length === 0) return
  const upd = d.prepare('UPDATE feeds SET type = ?, config = ? WHERE id = ?')
  const tx = d.transaction(() => {
    for (const r of rows) {
      const n = normalizeSourceType(r.type)
      let cfg: Record<string, unknown> = {}
      try {
        cfg = JSON.parse(r.config || '{}')
      } catch {
        cfg = {}
      }
      if (n.provider && !cfg.provider) cfg.provider = n.provider
      upd.run(n.type, JSON.stringify(cfg), r.id)
    }
  })
  tx()
}

function migrate(d: Database.Database): void {
  d.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS folders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      position INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS feeds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'feed',
      config TEXT NOT NULL DEFAULT '{}',
      folder_id INTEGER REFERENCES folders(id) ON DELETE SET NULL,
      site_url TEXT,
      icon TEXT,
      fetch_interval INTEGER NOT NULL DEFAULT 0,
      last_fetch_at INTEGER,
      last_status TEXT NOT NULL DEFAULT 'never',
      error TEXT,
      muted INTEGER NOT NULL DEFAULT 0,
      auto_summarize INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      feed_id INTEGER NOT NULL REFERENCES feeds(id) ON DELETE CASCADE,
      guid TEXT NOT NULL,
      url TEXT,
      title TEXT NOT NULL,
      author TEXT,
      content TEXT,
      snippet TEXT,
      published_at INTEGER,
      fetched_at INTEGER NOT NULL,
      image TEXT,
      lang TEXT,
      read INTEGER NOT NULL DEFAULT 0,
      starred INTEGER NOT NULL DEFAULT 0,
      saved INTEGER NOT NULL DEFAULT 0,
      archived INTEGER NOT NULL DEFAULT 0,
      cluster_id INTEGER,
      importance REAL,
      content_hash TEXT,
      UNIQUE(feed_id, guid)
    );
    CREATE INDEX IF NOT EXISTS idx_articles_feed ON articles(feed_id);
    CREATE INDEX IF NOT EXISTS idx_articles_published ON articles(published_at);
    CREATE INDEX IF NOT EXISTS idx_articles_read ON articles(read);
    CREATE INDEX IF NOT EXISTS idx_articles_hash ON articles(content_hash);

    CREATE TABLE IF NOT EXISTS article_ai (
      article_id INTEGER PRIMARY KEY REFERENCES articles(id) ON DELETE CASCADE,
      tldr TEXT,
      bullets TEXT NOT NULL DEFAULT '[]',
      entities TEXT NOT NULL DEFAULT '[]',
      tags TEXT NOT NULL DEFAULT '[]',
      sentiment TEXT,
      translated TEXT NOT NULL DEFAULT '{}',
      model TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    );
    CREATE TABLE IF NOT EXISTS article_tags (
      article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
      tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
      PRIMARY KEY (article_id, tag_id)
    );

    CREATE TABLE IF NOT EXISTS rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      field TEXT NOT NULL DEFAULT 'any',
      op TEXT NOT NULL DEFAULT 'contains',
      value TEXT NOT NULL,
      action TEXT NOT NULL,
      action_value TEXT,
      position INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS monitors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      config TEXT NOT NULL DEFAULT '{}',
      interval INTEGER NOT NULL DEFAULT 60,
      last_run_at INTEGER,
      last_status TEXT,
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'news_brief',
      query TEXT NOT NULL,
      interval_minutes INTEGER NOT NULL DEFAULT 360,
      model TEXT,
      last_run_at INTEGER,
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS briefings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER REFERENCES ai_tasks(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      range_label TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS highlights (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
      text TEXT NOT NULL,
      note TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS embeddings (
      article_id INTEGER PRIMARY KEY REFERENCES articles(id) ON DELETE CASCADE,
      dim INTEGER NOT NULL,
      vector BLOB NOT NULL
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS articles_fts USING fts5(
      title, content, author,
      content='articles', content_rowid='id',
      tokenize='unicode61'
    );

    CREATE TRIGGER IF NOT EXISTS articles_ai_ins AFTER INSERT ON articles BEGIN
      INSERT INTO articles_fts(rowid, title, content, author)
      VALUES (new.id, new.title, COALESCE(new.content, ''), COALESCE(new.author, ''));
    END;
    CREATE TRIGGER IF NOT EXISTS articles_ai_del AFTER DELETE ON articles BEGIN
      INSERT INTO articles_fts(articles_fts, rowid, title, content, author)
      VALUES ('delete', old.id, old.title, COALESCE(old.content, ''), COALESCE(old.author, ''));
    END;
    CREATE TRIGGER IF NOT EXISTS articles_ai_upd AFTER UPDATE OF title, content, author ON articles BEGIN
      INSERT INTO articles_fts(articles_fts, rowid, title, content, author)
      VALUES ('delete', old.id, old.title, COALESCE(old.content, ''), COALESCE(old.author, ''));
      INSERT INTO articles_fts(rowid, title, content, author)
      VALUES (new.id, new.title, COALESCE(new.content, ''), COALESCE(new.author, ''));
    END;

    CREATE TABLE IF NOT EXISTS clusters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      created_at INTEGER NOT NULL
    );

    -- Reading statistics
    CREATE TABLE IF NOT EXISTS reading_stats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
      read_at INTEGER NOT NULL,
      read_duration INTEGER NOT NULL DEFAULT 0,
      source_type TEXT,
      topic TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_reading_stats_date ON reading_stats(read_at);

    -- AI Topic tracking
    CREATE TABLE IF NOT EXISTS topics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      keywords TEXT NOT NULL DEFAULT '[]',
      auto_match INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS topic_articles (
      topic_id INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
      relevance REAL NOT NULL DEFAULT 1.0,
      added_at INTEGER NOT NULL,
      PRIMARY KEY (topic_id, article_id)
    );

    -- AI Article Insights
    CREATE TABLE IF NOT EXISTS article_insights (
      article_id INTEGER PRIMARY KEY REFERENCES articles(id) ON DELETE CASCADE,
      viewpoints TEXT NOT NULL DEFAULT '[]',
      stance TEXT,
      bias_indicators TEXT NOT NULL DEFAULT '[]',
      related_article_ids TEXT NOT NULL DEFAULT '[]',
      knowledge_connections TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL
    );

    -- AI Daily picks
    CREATE TABLE IF NOT EXISTS daily_picks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
      score REAL NOT NULL,
      reason TEXT,
      created_at INTEGER NOT NULL,
      UNIQUE(date, article_id)
    );
    CREATE INDEX IF NOT EXISTS idx_daily_picks_date ON daily_picks(date);

    -- Duplicate groups
    CREATE TABLE IF NOT EXISTS duplicate_groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      summary TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS duplicate_group_articles (
      group_id INTEGER NOT NULL REFERENCES duplicate_groups(id) ON DELETE CASCADE,
      article_id INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
      source_perspective TEXT,
      PRIMARY KEY (group_id, article_id)
    );

    -- Page watch snapshots (for pagewatch source type)
    CREATE TABLE IF NOT EXISTS page_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      feed_id INTEGER NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      content_hash TEXT NOT NULL DEFAULT '',
      fetched_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_page_snapshots_feed ON page_snapshots(feed_id, fetched_at DESC);
  `)
}

export function closeDb(): void {
  if (db) {
    db.close()
    db = null
  }
}
