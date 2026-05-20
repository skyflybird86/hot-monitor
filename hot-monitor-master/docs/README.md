# 🔥 热点监控工具 (Yupi Hot Monitor)

> 一款自动发现热点、智能识别真假内容、实时推送通知的 AI 工具

## 📋 项目概述

作为 AI 编程博主，需要第一时间获取热点信息（如 AI 大模型更新），本工具可以：
- 自动监控指定关键词的热点变化
- 利用 AI 识别假冒内容
- 第一时间发送通知
- 定期收集指定范围内的热点信息

## 🎯 核心功能

### 1. 关键词监控
- 用户输入要监控的关键词
- 当关键词相关内容出现时，利用 AI 识别真假
- 第一时间发送通知

### 2. 热点收集
- 每 30 分钟自动收集指定范围内的热点
- 多数据源聚合，确保信息全面
- AI 分析热点价值和可信度

### 3. 通知系统
- 浏览器实时推送 (WebSocket)
- 邮件通知 (SMTP)

## 🛠️ 技术栈

| 层级 | 技术 | 说明 |
|------|------|------|
| 前端 | React 19 + Vite 7 + TailwindCSS 4 | 响应式、科技感 UI |
| 后端 | Node.js + Express 5 | 轻量级 API 服务 |
| 数据库 | SQLite + Prisma 6 | 轻量存储、ORM |
| AI 服务 | OpenRouter API | 热点验证、内容分析 |
| 定时任务 | node-cron | 定时热点抓取 |
| 实时通信 | Socket.io | 浏览器推送 |
| 邮件 | Nodemailer | 邮件通知 |

## 📊 数据源

| 来源 | 方式 | 说明 |
|------|------|------|
| Bing 搜索 | 爬虫 | 无需 API，控制频率 |
| Google 搜索 | 爬虫 | 无需 API，控制频率 |
| Twitter/X | twitterapi.io | 官方 API 接口 |
| B 站 | 爬虫 | 视频热点 |
| Hacker News | 爬虫 | 技术热点 |
| 搜狗 | 爬虫 | 中文热点 |

## 📁 项目结构

```
hot-monitor-master/
├── docs/                    # 文档目录
│   ├── README.md           # 项目说明
│   ├── REQUIREMENTS.md     # 需求文档
│   ├── LOCAL_SETUP.md      # 本地运行指南
│   └── API_INTEGRATION.md  # API 文档
├── server/                  # 后端服务
│   ├── src/
│   │   ├── routes/         # API 路由
│   │   ├── services/       # 业务逻辑
│   │   │   ├── ai.ts       # AI 分析服务
│   │   │   ├── search.ts   # 搜索服务
│   │   │   ├── twitter.ts  # Twitter 服务
│   │   │   ├── chinaSearch.ts # 中文搜索服务
│   │   │   └── email.ts    # 邮件服务
│   │   ├── jobs/           # 定时任务
│   │   ├── providers/      # 数据源提供者
│   │   ├── utils/          # 工具函数
│   │   └── index.ts        # 入口文件
│   ├── prisma/             # Prisma ORM
│   └── package.json
├── client/                  # 前端应用
│   ├── src/
│   │   ├── services/       # API 调用
│   │   ├── utils/          # 工具函数
│   │   ├── App.tsx         # 主应用
│   │   └── main.tsx        # 入口文件
│   └── package.json
├── skills/                  # Agent Skills
│   └── hot-monitor/
└── README.md
```

## ⚙️ 配置说明

### 环境变量

```env
# 数据库
DATABASE_URL="file:./dev.db"

# 服务器配置
PORT=3001
CLIENT_URL=http://localhost:5173

# OpenRouter AI（必需）
OPENROUTER_API_KEY=your_openrouter_api_key

# Twitter API（可选）
TWITTER_API_KEY=your_twitter_api_key

# 邮件通知（可选）
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your_email@example.com
SMTP_PASS=your_email_password
NOTIFY_EMAIL=notify_to@example.com
```

### 配置步骤

1. 复制 `.env.example` 为 `.env`
2. 填入 OpenRouter API Key（必需）
3. 可选：填入 Twitter API Key 和邮件配置

## 🚀 快速开始

### 前置条件

- Node.js ≥ 18（推荐 20 LTS）
- OpenRouter API Key（必需）

### 安装与运行

```bash
# 1. 克隆项目
git clone https://github.com/liyupi/yupi-hot-monitor.git
cd yupi-hot-monitor

# 2. 安装后端依赖
cd server
npm install

# 3. 初始化数据库
npx prisma generate
npx prisma db push

# 4. 配置环境变量
cp .env.example .env
# 编辑 .env 文件填入你的 API Keys

# 5. 启动后端
npm run dev

# 6. 启动前端（新开终端）
cd ../client
npm install
npm run dev
```

### 访问地址

| 服务 | 地址 |
|------|------|
| 前端页面 | http://localhost:5173 |
| 后端 API | http://localhost:3001 |
| Prisma Studio | http://localhost:5555 |

## 📝 开发指南

### 代码规范

- 使用 TypeScript，严格模式
- ESLint 代码检查
- Prettier 代码格式化

### 开发流程

1. 分支管理：`main` 为主分支，`feature/*` 为功能分支
2. 提交规范：使用 Conventional Commits
3. 测试：`npm test` 运行测试

## 📄 许可证

MIT License

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！
