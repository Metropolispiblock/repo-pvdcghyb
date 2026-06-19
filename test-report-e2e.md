# ConsultHub — E2E 功能可用性测试报告

**方法**：在本地以 `npm run dev` 运行 Electron 应用，针对核心黄金路径做端到端实测（真实 DeepSeek API、真实抓取、真实搜索），并以录屏 + 数据库前后对比作为证据。

**结论**：3 项黄金路径全部通过（3/3）。无回归、无阻塞项。

---

## 测试结果一览

| # | 测试 | 结果 | 关键证据 |
|---|------|------|----------|
| 1 | 真实 DeepSeek AI 总结 | 通过 | AI 卡片渲染一句话总结+要点+实体；`article_ai` 1→2 |
| 2 | 自动发现添加订阅源 + 抓取 | 通过 | 自动发现 The Verge feed；`feeds` 2→3，抓取 10 篇真实文章 |
| 3 | 全文搜索（FTS5） | 通过 | 搜索 "Russian" 跨全部源过滤出 2 篇匹配文章 |

---

## Test 1 — 真实 DeepSeek AI 总结（核心证明）

打开一篇**此前未总结**的文章（Rocket Report），点击「AI 总结」按钮，触发真实 DeepSeek 调用。

- AI 卡片渲染：中文一句话总结 + 4 条要点（Blue Origin/New Glenn、NASA、Maritime Launch Services、加拿大）+ 实体 chips（Blue Origin、New Glenn、Jeff Bezos、Elon Musk、SpaceX、Blue Moon、NASA…）+ 标签。
- 数据库验证：`select count(*) from article_ai` 由 **1 → 2**，证明新摘要已落库（真实 API 调用，非缓存/mock）。

![AI 总结卡片](/home/ubuntu/screenshots/screenshot_zoom_8e49937f87e04bed9bbf3cb06d0d0291.png)

**结果：通过**

---

## Test 2 — 自动发现添加订阅源 + 抓取（信息摄取链路）

在「添加订阅源」弹窗输入站点首页 `https://www.theverge.com/`（非直接 feed 地址），点击「自动发现」。

- 自动发现成功定位到：`The Verge --- https://www.theverge.com/rss/index.xml`
- 点击该结果并「添加订阅源」后，侧栏新增 The Verge 源，列表抓取到 **10 篇真实当期文章**（游戏展会、GOG、Summer Game Fest 2026 等）。
- 数据库验证：`feeds` 由 **2 → 3**，The Verge 文章数 = 10。

<table>
<tr><td align="center"><b>自动发现命中 feed</b></td><td align="center"><b>添加后抓取到真实文章</b></td></tr>
<tr>
<td><img src="/home/ubuntu/screenshots/screenshot_d03f41ed3a964401ab2584df8d7d3f23.png" width="430"></td>
<td><img src="/home/ubuntu/screenshots/screenshot_9a69d9b182234342a70e2d1028198c9d.png" width="430"></td>
</tr>
</table>

**结果：通过**

---

## Test 3 — 全文搜索（FTS5）

切换到「全部」源，在顶栏搜索框输入 `Russian`。

- 列表从全部文章过滤为 **恰好 2 篇** 标题/正文包含 "Russian" 的文章（"…International Space Station air leak…"、"These LLMs are the best at resisting Russian propaganda"）。
- 说明：搜索作用域随当前所选源；选中单一源时仅在该源内检索，选「全部」可跨源检索。

![全文搜索结果](/home/ubuntu/screenshots/screenshot_zoom_ecc4eca2fdff41fba94036709e109b1e.png)

**结果：通过**

---

## 说明与范围

- 本轮聚焦本次会话变更与核心黄金路径（摄取 / AI / 搜索）。阅读行为（滚动即已读、自动跳转）、简报复制/导出已在上一轮验证通过，未重复。
- 语义搜索、监听、规则引擎、时间线等为已声明并曾冒烟测试的功能，本轮未逐一回归。
- 全程未发现回归或异常。
