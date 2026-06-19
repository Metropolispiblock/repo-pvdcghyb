# Test Plan — Reading Behaviors & Briefing Export (commit f85cd60)

App: ConsultHub Electron dev app (already running locally). Feed: Ars Technica (14 articles, all unread).

## What changed
- `markReadOnScroll`, `autoAdvance`, `markReadOnOpen` settings now actually drive behavior (previously dead toggles).
- Briefing panel gains 复制 / 导出 MD actions.
- AI summary card now shows extracted entities.

## Test 1 — mark-read-on-scroll (primary)
Code: ArticleList.tsx:74-98 (scroll handler), :155-166 (data attrs).
Steps:
1. Precondition: open Settings → 阅读行为, ensure "滚动即标记已读" is OFF. Close settings. In 全部资讯 list, scroll down then back up — top articles still show blue unread dot + bold title. (Adversarial baseline: OFF must NOT mark read.)
2. Open Settings → 阅读行为, toggle "滚动即标记已读" ON. Also set "打开后自动标记已读" OFF so selection clicks don't confound. Close settings.
3. In the list, scroll down so the first several articles move above the top edge.
Pass/fail:
- PASS: articles that scrolled above the top lose their blue unread dot and switch from bold to normal weight; the sidebar feed unread count (currently 13/14) decreases accordingly.
- FAIL: titles stay bold with blue dots after scrolling; unread count unchanged.

## Test 2 — auto-advance on mark-read (primary)
Code: ArticleList.tsx:56-62.
Steps:
1. Settings → 阅读行为: "读完自动跳到下一篇" ON, "打开后自动标记已读" OFF (so opening doesn't auto-read). Close settings.
2. Click the first article to select it (selection highlight bar on left).
3. Press the `m` key.
Pass/fail:
- PASS: the selected article is marked read AND the selection highlight moves to the NEXT article in the list (reader pane updates to next article's title).
- FAIL: selection stays on the same article after pressing `m`.
- Adversarial control: repeat with "读完自动跳到下一篇" OFF → pressing `m` marks read but selection stays put.

## Test 3 — briefing copy / export
Code: BriefingPanel.tsx:11-26, 66-84.
Pre: 简报库 must contain at least one briefing (generate via command palette "生成事件时间线" if empty).
Steps:
1. Open 简报库 (sidebar), select a briefing.
2. Click 复制.
3. Click 导出 MD.
Pass/fail:
- PASS (复制): a success toast "已复制到剪贴板" appears.
- PASS (导出 MD): a file download is triggered (Electron download / no error); button does not throw.
- FAIL: clicking either button throws a console error or no toast appears for 复制.

## Out of scope
- Entities display (requires live DeepSeek summarize; AI already proven in prior recording) — will spot-check only if time permits, labeled as such.
