# E2E Test Plan — ConsultHub 功能可用性验证

Goal: prove the app's core value chain works end-to-end at runtime: ingestion (fetch/parse), AI (real DeepSeek), and search. App runs locally via `npm run dev`. DeepSeek key is configured in settings (verified len=35). Existing data: 2 feeds, 20 articles, only 1 already AI-summarized.

## Test 1 — Live DeepSeek AI summary (primary, strongest proof)
Code: `Reader.tsx:152-153` ("AI 总结" button → `doSummarize` → `summarizeArticle(id)` → `api.ai.summarize`). Result persists in `article_ai`.
Why adversarial: pick an article with **no** existing AI summary, so a working impl must produce a NEW summary via a real network call; a broken impl shows an error/empty/nothing.
Steps:
1. In the article list, click an article that has not been summarized (e.g. "Rocket Report..." or any not previously opened).
2. In the reader toolbar, click "AI 总结".
3. Wait for the AI card to populate.
Pass/fail:
- PASS: within ~3-30s the AI summary card renders non-empty Chinese TL;DR text + at least one bullet point (要点). Entities/tags chips may also appear. `article_ai` row count increases (verify via sqlite: was 1).
- FAIL: card stays empty, shows an error toast, or no content after 60s.

## Test 2 — Add feed via auto-discover + fetch (ingestion)
Code: `AddFeedModal.tsx` — RSS URL input + "自动发现" button (`:142` `discover()` → `api.feeds.discover`), discovered results clickable (`:152`), submit "添加订阅源" (`:224` → `api.feeds.add`).
Why adversarial: use a site URL (not a direct feed URL) so auto-discover must actually find the feed; then the new feed must fetch real articles. A broken pipeline yields 0 discovered or 0 articles.
Steps:
1. Click "添加订阅源" (bottom-left).
2. Ensure type = RSS. In the URL field type a site homepage: `https://www.theverge.com/`.
3. Click "自动发现".
4. Click a discovered feed entry to select it, then click "添加订阅源".
5. Observe the new feed in the sidebar and its articles loading in the list.
Pass/fail:
- PASS: 自动发现 returns ≥1 discovered feed; after adding, a new feed appears in the sidebar with unread count ≥1 and its articles render in the list (real titles, not placeholders).
- FAIL: discover returns nothing, add throws, or feed shows 0 articles / error status.
- Fallback if theverge is network-blocked: try `https://arstechnica.com/` or right-click refresh an existing feed to prove fetch still works (label as fallback).

## Test 3 — Full-text search (FTS5)
Code: TopBar search input → `ArticleQuery.search` → FTS5 `articles_fts`.
Why adversarial: search a term known to exist in exactly some titles; result set must shrink to matching items only.
Steps:
1. Click the top search box.
2. Type a word present in a known article title (e.g. `Rocket` or `Russian`).
Pass/fail:
- PASS: the list filters to only articles whose title/content matches the term (count visibly drops from full list to the matching subset; matching title visible).
- FAIL: list unchanged, shows all articles, or errors.

## Evidence
Record the full flow. Verify Test 1 additionally via sqlite `select count(*) from article_ai` before/after.

## Out of scope (already proven in prior sessions / to save budget)
- Reading behaviors (markReadOnScroll/autoAdvance) and briefing copy/export — verified earlier this session.
- Semantic search, monitors, rules, timeline — declared & previously smoke-tested.
