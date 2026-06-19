# ConsultHub 分享服务器

一个零依赖的最小后端，把桌面端生成的报告托管为**真·在线分享链接**。

## 运行

```bash
cd server
npm start          # 或：node index.mjs
# 默认监听 http://localhost:8787
```

环境变量：

| 变量 | 说明 | 默认 |
| --- | --- | --- |
| `PORT` | 监听端口 | `8787` |
| `DATA_DIR` | 报告存储目录（JSON 文件） | `./data` |
| `PUBLIC_BASE_URL` | 返回链接使用的公网基址（部署到域名时设置） | 由请求头推断 |

## 接口

- `POST /api/share`，body：`{ "title": "...", "markdown": "..." }` → 返回 `{ "id", "url" }`
- `GET /s/:id` → 渲染在线分享页（HTML）
- `GET /` → 健康检查

## 桌面端接入

在 ConsultHub「设置 → 分享」里把「分享服务器地址」填为本服务的基址（如 `http://localhost:8787` 或你的公网地址）。
填写后，报告「分享」会上传到该服务器并复制返回的公开链接；留空则回退为导出本地自包含 HTML 文件。

## 部署

任何支持 Node 18+ 的环境即可（裸机 / Docker / PaaS）。建议反向代理到 HTTPS 域名，并设置 `PUBLIC_BASE_URL=https://your-domain`。
