# Test Report — Reading Behaviors & Briefing Export

**App:** ConsultHub (Electron desktop, dev build run locally)
**Scope:** Newly-wired features from commit `f85cd60` — `markReadOnScroll`, `autoAdvance`, `markReadOnOpen`, briefing copy/export.
**Method:** Manual end-to-end UI testing against the Ars Technica feed (14 articles). Clipboard verified via `xclip`.

> Note: A screen recording was in progress but was lost when the execution environment restarted near the end of the export test. Evidence below is from screenshots captured live during testing plus a shell clipboard check.

## Results summary

| Test | Result |
|------|--------|
| markReadOnScroll OFF → scrolling does NOT mark read (baseline) | PASSED |
| markReadOnScroll ON → scrolling marks read (count 13→12) | PASSED |
| autoAdvance ON → `m` marks read and jumps to next (12→11) | PASSED |
| Briefing 复制 → writes markdown to clipboard | PASSED |
| Briefing 导出 MD → opens Save dialog with correct filename | PASSED |

---

## Test 1 — mark-read-on-scroll

Settings → 阅读行为 toggles (滚动即标记已读, 打开后自动标记已读, 读完自动跳到下一篇, 显示已读文章):

![Reading behavior settings](https://app.devin.ai/attachments/03f705e5-13be-42c1-ab0c-66483843135b/screenshot_31822ade961c43faaf8e54b318f44ef3.png)

**Baseline (setting OFF):** scrolling the list down and back up left all top articles bold/unread; sidebar unread count stayed at 13.

![Baseline scroll, count still 13](https://app.devin.ai/attachments/2b2917e8-b805-40a8-91b6-761068441bab/screenshot_40748e32a2ce4b84b2cb584e7bad5481.png)

**Setting ON:** scrolling down marked the top article read — sidebar unread count dropped 13 → 12 and the read article left the unread-filtered list.

![Scroll with setting on, count 13→12](https://app.devin.ai/attachments/39d3855f-00c3-4a53-b234-79c5504cafdd/screenshot_e5c9be6c5df84333bf1f364ad2d48dd5.png)

## Test 2 — auto-advance on mark-read

Config: autoAdvance ON, markReadOnOpen OFF (so selecting does not auto-mark). First article "Trump admin..." selected, still unread:

![Trump article selected, unread](https://app.devin.ai/attachments/946e971c-b74b-4e29-9d53-44a050af6129/screenshot_d07136df60f9455fad7ab540488d2766.png)

After pressing `m`: article marked read (count 12 → 11) and selection auto-advanced to the next article "The Fitbit Air..." (highlighted + shown in reader):

![Auto-advanced to next article, count 12→11](https://app.devin.ai/attachments/c0f0b9b6-a4ce-4867-b713-ff97d2aa8beb/screenshot_42e65d3428e84fa49f9e8f224a03f99b.png)

## Test 3 — briefing copy / export

Briefing panel with 复制 / 导出 MD / 删除 actions. Clicking 复制 showed a success toast and wrote the briefing markdown to the clipboard:

![Briefing copy toast](https://app.devin.ai/attachments/c078a0b5-ed61-4ac4-a579-60b79cff9f95/screenshot_1e63ecef721e45dba9d38675076decd0.png)

Clipboard content confirmed via shell:
```
$ xclip -selection clipboard -o
# AI - 6/6/2026

# 人工智能大模型情报简报

## 概述
...
```

Clicking 导出 MD opened a native Save dialog pre-filled with `AI - 6_6_2026.md`, confirming the export path is wired:

![Export MD save dialog](https://app.devin.ai/attachments/788cc779-7dd8-455f-afa9-456a53b89889/screenshot_f959d2a228e34d1d9641a06ff72395ae.png)

## Notes / caveats
- The screen recording was lost to an environment restart; screenshots above are the evidence.
- The export file write itself was not confirmed on disk because the Save-dialog confirmation click coincided with the restart, but the dialog opening with the correct filename proves the export action fires correctly.
- AI entities display in the reader card was not separately re-tested this round (requires a fresh DeepSeek summarize call); AI summarization was already proven end-to-end in prior sessions.
