# 评委 / 开发者复现与安全校验命令

```bash
git clone https://github.com/tom61-bl/hmc-health-factcheck.git
cd hmc-health-factcheck/web-factcheck
npm install

# 1. 运行 51 项自动化安全与防错配测试（含零裸首页、零 sogou 空白页、双因子防误匹配黑名单）
npm test

# 2. 类型检查与生产构建
npm run build
```

> 密钥安全说明：DeepSeek 与 Serper 密钥仅以 `secret_text` 加密存储于 Cloudflare Worker 服务端（`api.hmc-factcheck.workers.dev`），前端构建产物与公开 GitHub 仓库均已校验 **零密钥泄漏**。
