# 09 · 开发指南

## 环境要求

- Node.js 18+(建议 20 LTS)
- npm
- 原生模块 `better-sqlite3` 会在安装时通过 `electron-builder install-app-deps`(`postinstall`)针对 Electron ABI 重建。

## 安装

```bash
npm install
```

## 常用脚本(package.json)

| 命令 | 作用 |
|------|------|
| `npm run dev` | 启动开发模式(electron-vite,热更新) |
| `npm run start` | 预览已构建产物(electron-vite preview) |
| `npm run lint` | ESLint(带缓存) |
| `npm run format` | Prettier 格式化 |
| `npm run typecheck` | 类型检查(node + web 两套 tsconfig) |
| `npm run build` | typecheck + electron-vite 构建 |
| `npm run build:win` | 构建 + 打包 Windows |
| `npm run build:mac` | 构建 + 打包 macOS |
| `npm run build:linux` | 构建 + 打包 Linux |

## 提交前检查

提交前请确保通过:

```bash
npm run typecheck
npm run lint
npm run build
```

## 跨平台打包

打包基于 `electron-builder`(配置见 `electron-builder.yml`)。三平台分别用 `build:win` / `build:mac` / `build:linux`。注意:在某平台上交叉打包另一平台可能需要额外工具链,建议在目标平台或 CI 上分别打包。

## 代码约定

- **TypeScript 严格类型**:主/渲染通过 `src/shared/types.ts` 的 `ConsultHubAPI` 共享接口契约,改接口要同步 main 与 preload 两端。
- **UI 仅用字体图标**(Remix Icon),不使用 emoji。
- **样式零硬编码颜色**,统一用 `src/renderer/src/assets/main.css` 中的 CSS 变量(明 / 暗 / 护眼)。
- **密钥不入库**:API Key 等只存本地设置,不写进代码或提交。
- 副作用集中在主进程;渲染层只通过 `window.api` 调用。

## 首次运行配置

1. `npm run dev` 启动应用。
2. 打开设置 → AI 与模型,填入 DeepSeek API Key,点「测试连接」。
3. 添加订阅源(可直接贴站点首页,走 Feed 自动发现),或导入 OPML。
4. (可选)开启「本地语义索引」以启用语义搜索 / RAG。

## 目录与模块

详见 [02 · 架构设计](02-architecture.md)。新增信息源 provider 的步骤见 [04 · 信息源与协议](04-sources.md)。
