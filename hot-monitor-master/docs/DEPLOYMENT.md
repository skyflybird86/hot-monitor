# 部署指南

## 概述

本文档介绍如何部署热点监控工具到生产环境。

## 环境要求

- Node.js ≥ 18（推荐 20 LTS）
- npm 或 yarn
- OpenRouter API Key（必需）

## 部署步骤

### 1. 克隆项目

```bash
git clone https://github.com/liyupi/yupi-hot-monitor.git
cd yupi-hot-monitor
```

### 2. 安装依赖

```bash
# 后端依赖
cd server
npm install

# 前端依赖
cd ../client
npm install
```

### 3. 配置环境变量

复制并编辑 `.env` 文件：

```bash
cp server/.env.example server/.env
```

编辑 `server/.env`，填入以下必填配置：

```env
# 数据库配置
DATABASE_URL="file:./dev.db"

# 服务器配置
PORT=3001
CLIENT_URL=http://your-domain.com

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

### 4. 初始化数据库

```bash
cd server
npx prisma generate
npx prisma db push
```

### 5. 构建项目

```bash
# 后端构建
cd server
npm run build

# 前端构建
cd ../client
npm run build
```

### 6. 启动服务

#### 开发模式

```bash
# 终端1：启动后端
cd server && npm run dev

# 终端2：启动前端
cd client && npm run dev
```

#### 生产模式

```bash
# 启动后端服务
cd server && npm start
```

## 生产环境部署

### 使用 PM2（推荐）

```bash
# 安装 PM2
npm install -g pm2

# 启动后端服务
cd server
pm2 start dist/index.js --name hot-monitor-server

# 保存 PM2 配置
pm2 save
pm2 startup
```

### 使用 Docker

创建 `Dockerfile`：

```dockerfile
FROM node:20-alpine

WORKDIR /app

# 安装后端依赖
COPY server/package*.json ./server/
RUN cd server && npm ci --only=production

# 构建后端
COPY server/ ./server/
RUN cd server && npm run build

# 安装前端依赖
COPY client/package*.json ./client/
RUN cd client && npm ci --only=production

# 构建前端
COPY client/ ./client/
RUN cd client && npm run build

# 复制环境变量模板
COPY server/.env.example ./server/.env

EXPOSE 3001

CMD ["node", "server/dist/index.js"]
```

构建并运行：

```bash
# 构建镜像
docker build -t yupi-hot-monitor .

# 运行容器
docker run -p 3001:3001 -v $(pwd)/server/prisma:/app/server/prisma yupi-hot-monitor
```

## 反向代理配置（Nginx）

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # 前端静态文件
    location / {
        root /path/to/client/dist;
        try_files $uri $uri/ /index.html;
    }

    # API 代理
    location /api/ {
        proxy_pass http://localhost:3001/api/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_cache_bypass $http_upgrade;
    }

    # WebSocket 代理
    location /socket.io/ {
        proxy_pass http://localhost:3001/socket.io/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_cache_bypass $http_upgrade;
    }
}
```

## 环境变量说明

| 变量名 | 必填 | 默认值 | 说明 |
|--------|------|--------|------|
| `DATABASE_URL` | 是 | - | 数据库连接地址 |
| `OPENROUTER_API_KEY` | 是 | - | OpenRouter API Key |
| `PORT` | 否 | 3001 | 后端服务端口 |
| `CLIENT_URL` | 否 | http://localhost:5173 | 前端地址 |
| `TWITTER_API_KEY` | 否 | - | Twitter API Key |
| `SMTP_HOST` | 否 | - | 邮件服务器地址 |
| `SMTP_PORT` | 否 | 587 | 邮件服务器端口 |
| `SMTP_SECURE` | 否 | false | 是否使用 SSL |
| `SMTP_USER` | 否 | - | 邮件账号 |
| `SMTP_PASS` | 否 | - | 邮件密码 |
| `NOTIFY_EMAIL` | 否 | - | 接收通知的邮箱 |

## 常见问题

### 1. 端口被占用

```bash
# 查找占用端口的进程
lsof -ti:3001

# 杀死进程
kill -9 <pid>
```

### 2. 数据库连接失败

确保 `DATABASE_URL` 配置正确，且数据库文件目录有读写权限。

### 3. OpenRouter API 调用失败

检查 API Key 是否正确，以及 OpenRouter 账户是否有足够的额度。

## 备份与恢复

### 备份数据库

```bash
cd server
cp prisma/dev.db ../backups/dev.db.backup
```

### 恢复数据库

```bash
cd server
cp ../backups/dev.db.backup prisma/dev.db
```

## 日志管理

### 查看服务日志

```bash
# PM2 日志
pm2 logs hot-monitor-server

# 或查看文件日志
tail -f server/logs/app.log
```

## 安全建议

1. 使用 HTTPS 协议
2. 定期更新依赖
3. 限制 API 调用频率
4. 使用环境变量管理敏感信息
5. 配置防火墙规则
