# 烟火有谱｜DeepSeek 与通义千问视觉公网部署说明

版本：v1.4.0

## 为什么必须部署后端

一句话录入、推荐解释和食材替换调用 DeepSeek API，拍照识别食材调用通义千问视觉模型，都不再使用本机规则生成替代结果。

访问者不需要自己的 API 密钥，但必须通过你部署的网址访问：

```text
用户浏览器
   ↓ 同源 /api/ai/*
烟火有谱 Node 服务
   ↓ 服务端 DEEPSEEK_API_KEY / QWEN_API_KEY
DeepSeek API / 通义千问视觉 API
```

不能把 `DEEPSEEK_API_KEY` 或 `QWEN_API_KEY` 写进 HTML、前端 JavaScript 或公开 GitHub 仓库。只发送 Zip 或使用纯静态托管时，AI 功能会明确不可用。

## 必需环境变量

| 变量 | 示例 | 说明 |
|---|---|---|
| `DEEPSEEK_API_KEY` | `sk-...` | 必填，只放在部署平台的 Secret/Environment 设置中 |
| `DEEPSEEK_MODEL` | `deepseek-flash` | 默认模型，适合常规结构化任务；旧配置须使用账户模型列表中可用的名称 |
| `QWEN_API_KEY` | `sk-...` | 拍照识别必填（阿里云百炼 DashScope 密钥）；不配置时照片识别明确不可用 |
| `QWEN_VISION_MODEL` | `qwen-vl-max` | 视觉模型，默认即可 |
| `PORT` | `8787` | 多数平台会自动注入 |
| `AI_RATE_LIMIT_PER_MINUTE` | `30` | 单 IP 每分钟 AI 请求上限 |
| `AI_TIMEOUT_MS` | `45000` | DeepSeek 与通义千问请求超时 |
| `SUPABASE_URL` | `https://<project-ref>.supabase.co` | 菜谱助手使用的现有 RAG 项目，须处于运行状态 |
| `SUPABASE_SECRET_KEY` | 服务端 Secret Key | 菜谱助手检索必需；也可使用 `SUPABASE_SERVICE_ROLE_KEY` |
| `EMBEDDING_API_KEY` | Voyage API Key | 菜谱助手检索必需，只放服务端 |
| `EMBEDDING_MODEL` / `EMBEDDING_DIM` | `voyage-4` / `1024` | 沿用现有 RAG 向量约定 |
| `TRUST_PROXY` | `true` | 仅在可信反向代理平台上开启 |

不要在部署环境设置自定义 `DEEPSEEK_BASE_URL` 或 `QWEN_VISION_BASE_URL`，除非你明确使用可信代理。生产环境默认使用 `https://api.deepseek.com` 和 `https://dashscope.aliyuncs.com/compatible-mode/v1`。

## 本机联网测试

1. 把 `.env.example` 复制为 `.env`。
2. 在 `.env` 填写 `DEEPSEEK_API_KEY`。
3. 执行：

```powershell
npm start
```

4. 打开 `http://127.0.0.1:8787`。
5. 访问 `http://127.0.0.1:8787/api/ai/status`，确认 `configured` 为 `true`。

## 通用 Node 部署

部署平台需要满足：

- 支持 Node.js 18 或更高版本；
- 能运行 `npm start`；
- 能配置 Secret 环境变量；
- 能提供 HTTPS 公网域名；
- 网页与 `/api/ai/*` 使用同一域名。

启动命令：

```text
npm start
```

健康检查：

```text
GET /healthz
```

## Vercel 预览部署

当前 Vercel 适配在 `codex/vercel-deployment` 分支开发。首次上线建议先部署这个分支生成 Preview，完整验收后再合并到 `main`。

### 项目结构

```text
GitHub 分支
   → npm run build
dist/ 静态网页与图片
   → Vercel CDN
api/ai/[operation].mjs
   → Vercel Node.js Function
   → DeepSeek API
```

`tools/build_vercel_output.mjs` 只把 `index.html`、`assets/`、`data/`、`src/js/` 和 `src/styles/` 放入 `dist/`。`.env`、`server.mjs`、`package.json` 和服务端源码不会成为公开静态文件。

修改正式菜谱时编辑 `tools/recipe_data.mjs`。正式构建重新生成网页文件，并把同一版的配方和检索向量同时更新到 `kb_documents.normalized_json` 和 `kb_chunks`。助手按网页的发布版本号限定查询范围。原有研究资料继续用于后台工作流。构建环境需要现有 Supabase、Voyage AI 配置及 Vercel 系统变量。写入或回读校验失败时构建会退出。本地和预览助手需要数据库已有对应版本。回退旧网页前应重新同步对应的菜谱和向量。

### Vercel 控制台设置

1. 使用 GitHub 登录 Vercel，并导入私有仓库 `mayiwei442-bojack/yanhuo-youpu`。
2. Production Branch 保持 `main`；`codex/vercel-deployment` 只生成 Preview。
3. `vercel.json` 已声明构建命令 `npm run build` 和输出目录 `dist`，通常不需要在控制台重复填写。
4. 在 Project Settings → Environment Variables 添加下列变量，并至少勾选 Preview：

| 变量 | Preview 建议值 | 是否必需 |
|---|---|---|
| `DEEPSEEK_API_KEY` | 你的真实 DeepSeek Key | 是 |
| `DEEPSEEK_MODEL` | `deepseek-v4-flash` | 建议 |
| `QWEN_API_KEY` | 你的真实阿里云百炼 Key | 拍照识别必需 |
| `QWEN_VISION_MODEL` | `qwen-vl-max` | 建议 |
| `AI_RATE_LIMIT_PER_MINUTE` | `30` | 建议 |
| `AI_TIMEOUT_MS` | `45000` | 建议 |

Vercel 会自动提供端口和代理环境，不要配置 `PORT`，也不需要手动设置 `VERCEL`。真实密钥不得写入 `vercel.json`、GitHub Actions、HTML 或前端 JavaScript。

### Preview 验收

部署成功后依次检查：

```text
GET https://你的预览网址/healthz
GET https://你的预览网址/api/ai/status
```

随后在网页中测试一句话录入、推荐解释和食材替换。三项功能都通过后，才把 `codex/vercel-deployment` 合并到 `main`。

当前每 IP 限流使用函数实例内存，只是基础费用保护；Vercel 多实例之间不会共享计数。正式扩大访问量前，应改用 Vercel Firewall Rate Limiting 或持久化限流服务。

## Docker 部署

构建：

```powershell
docker build -t yanhuo-youpu .
```

运行：

```powershell
docker run --rm -p 8787:8787 --env-file .env yanhuo-youpu
```

本机 `.env` 已被 Git 和 Docker 构建上下文排除。生产环境仍应在平台 Secret 设置中填写密钥，不要把真实密钥保存在命令历史、Dockerfile 或镜像中。

## 已实现的 AI 接口

- `GET /api/ai/status`
- `POST /api/ai/parse-ingredients`
- `POST /api/ai/explain-recommendation`
- `POST /api/ai/suggest-substitutions`
- `POST /api/ai/recognize-ingredient-photo`

前三项文本能力由 DeepSeek 提供；照片识别由通义千问视觉模型提供，照片先在浏览器本机压缩（最长边 1280 像素）再上传，识别结果必须逐项确认后才会加入食材篮。未配置 `QWEN_API_KEY` 时该接口返回明确错误，照片不会上传。

## 上线前检查

- DeepSeek 账户有可用余额。
- 阿里云百炼账户已开通通义千问视觉模型（拍照识别需要）。
- 密钥只存在部署平台 Secret 中。
- 网址使用 HTTPS。
- `/api/ai/status` 显示 DeepSeek 已配置，`capabilities.vision` 为 `true`。
- 连续测试一句话录入、推荐解释、替换建议和拍照识别。
- 根据真实访问量调整限流和费用告警。
- 不把 `.env`、日志或用户输入提交到 Git。
