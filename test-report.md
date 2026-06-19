# 知枢 ConsultHub — P1–P3 功能端到端验证报告

构建：`npm run typecheck` 通过 · `npm run lint` 通过（0 error，3 个既有 react-hooks warning）· `npm run build` 通过
运行：`npm run dev` 启动 Electron，订阅 Ars Technica（14 篇）实测以下新功能。

## 走查结果

| 测试 | 结果 | 说明 |
| --- | --- | --- |
| 阅读器划词高亮 | 通过 | 选中正文文字浮出「高亮」按钮，点击后生成「高亮批注 (1)」区块并 Toast「已添加高亮」 |
| 语义搜索开关 | 通过 | 顶栏语义开关切换激活态；输入「rocket」即时过滤为 2 篇相关文章 |
| 命令面板新增命令 | 通过 | Ctrl+K 列出「生成事件时间线（当前列表）」与「重建语义索引」 |
| AI 事件时间线 | 通过 | DeepSeek 返回结构化「事件时间线」（3 条分组时间线 + 态势小结），写入简报库 |
| 网页变更监听 - 创建 | 通过 | 「网页变更」标签填写名称/URL/CSS 选择器后生成带「网页」徽标的监听项 |
| 网页变更监听 - 执行 | 通过 | 「立即执行」抓取页面、建立基线哈希，侧栏出现回流订阅源「监听 · Example」 |
| 本地语义索引设置 | 通过 | 开启「本地语义索引」后显示「重建语义索引」维护按钮 |
| 系统设置 | 通过 | 文章保留天数、开机自启动、重要资讯桌面通知开关齐备 |

## 截图

**阅读器划词高亮（已添加高亮）**
![highlight](https://app.devin.ai/attachments/eb88f69d-d818-4076-9d26-08e13c1d4d1f/screenshot_8eeb429aee6c47fbad1deaa9711c3fa5.png)

**语义搜索 / 搜索过滤（rocket → 2 篇）**
![search](https://app.devin.ai/attachments/6e8c7387-f24e-4baa-b33f-13779b7e76b5/screenshot_f8ce0511ee264ebb8b5f16ead0000097.png)

**命令面板新增命令（时间线 / 重建索引）**
![cmdk](https://app.devin.ai/attachments/b730210d-f3ce-4f19-bdc8-8b0cb1b8bb03/screenshot_3d6b2bc70ee34986a4931cd5c16a969f.png)

**AI 事件时间线（DeepSeek 实测输出）**
![timeline](https://app.devin.ai/attachments/fff66613-3ab0-479d-ac72-a4955160e918/screenshot_5e485283cc984e53a41ba5180d1afe75.png)

**网页变更监听执行（已建立基线 + 回流订阅源）**
![monitor](https://app.devin.ai/attachments/259efdc9-0b56-4109-a506-4eb6078e50c6/screenshot_867110ff36c9427e8a876a257a65829e.png)

**本地语义索引设置（开启后显示重建按钮）**
![embeddings](https://app.devin.ai/attachments/21d89abc-fe18-44a6-b553-6f6c06d6074e/screenshot_c32dd1b3f0ce46cd8e981d0d2027c188.png)

**系统设置（保留天数 / 开机自启 / 桌面通知）**
![system](https://app.devin.ai/attachments/6e724d62-0b51-400e-956c-86e7e5c5bb75/screenshot_17f6e13879bb451595c9e08135781201.png)
