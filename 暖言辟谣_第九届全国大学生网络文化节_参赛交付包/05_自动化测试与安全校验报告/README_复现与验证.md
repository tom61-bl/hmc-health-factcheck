# 评委 / 开发者复现与安全校验命令（v12-precision）

```bash
git clone https://github.com/tom61-bl/hmc-health-factcheck.git
cd hmc-health-factcheck/web-factcheck
npm install

# 1. 运行 66 项自动化安全、临床边界、极性消歧与外链相关性门禁测试
npm test

# 2. TypeScript 严格类型检查与生产代码分割构建
npm run build
```

## 线上同源服务实证校验命令

```bash
# 验证 Cloudflare Pages 同源 _worker.js 版本（预期返回 v12-precision）
curl https://hmc-health-factcheck.pages.dev/api/health

# 验证冷门高危用药外链相关性过滤（预期返回央视网/权威单篇，零手足口病等无关网页）
curl "https://hmc-health-factcheck.pages.dev/api/articles?q=%E9%AB%98%E8%A1%80%E5%8E%8B%E5%90%83%E9%98%BF%E5%8F%B8%E5%8C%B9%E6%9E%97%E8%83%BD%E9%85%8D%E4%B8%89%E4%B8%83%E7%B2%89%E5%90%97&v=12"
```

> **零密钥泄漏说明**：`DEEPSEEK_API_KEY` 与 `SERPER_API_KEY` 仅以 `secret_text` 加密存储于 Cloudflare Pages 同源 `_worker.js` 服务端；`src/App.tsx` 已禁止读取本地 `VITE_DEFAULT_API_KEY`，构建产物 `dist/assets/*.js` 已自动化扫描验证 **`LEAKED_COUNT=0`**。
