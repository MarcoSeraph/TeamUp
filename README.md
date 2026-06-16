# TeamUp

TeamUp 是一个专为业余足球俱乐部打造的会员制管理系统，提供从球员注册、比赛发布到报名排队、赛后数据统计的一站式解决方案。

## 特性
- **会员管理**：支持受邀注册机制，确保俱乐部成员的真实性，并支持管理员设置成员角色（管理员、记录员、成员）。
- **活动发布**：支持发布友谊赛、联赛和杯赛，记录比赛的时间、场地、费用和人员上限。
- **排队报名**：内置先到先得的报名排队机制；如果比赛名额已满，球员可以进入候补队列，在有人请假时自动递补。
- **数据榜单**：统计球员的出勤率、进球和助攻数据。拥有排行榜模块，并支持点击球员查看详尽的单场数据记录。
- **移动端优先**：前端基于 Vant 4 构建了极佳的移动端交互体验，包含玻璃拟态 (Glassmorphism) 卡片和深色模式视觉支持。

## 技术栈
- **前端**: Vue 3 (Composition API), Vite, TypeScript, Vant 4, Pinia, Vue Router
- **后端**: Node.js, Koa.js, MySQL (mysql2/promise)
- **其他**: JSON Web Token (JWT) 身份认证，Axios 网络请求

## 快速开始

### 1. 前置要求
- Node.js (建议 v18+)
- MySQL (建议 8.0+)

### 2. 环境配置
克隆代码并安装依赖：
```bash
# 在根目录安装后端和 concurrently 依赖
npm install

# 安装前端依赖
cd client
npm install
```

### 3. 数据库配置
1. 在 MySQL 中创建名为 `teamup` 的数据库。
2. 配置环境变量：可以参考代码中的配置（默认连接本地 `root` 用户），或者配置你的 `.env`。
3. （如果是第一次运行，你需要执行数据库迁移或者导入 schema，请参考 `src/db/migrate.js` 了解表结构）。

### 4. 运行服务
在项目根目录运行以下命令，即可同时启动前端（Vite）和后端（Koa）：

```bash
npm run dev
```

该命令会同时启动：
- **后端 API**: `http://localhost:3000`
- **前端页面**: `http://localhost:5173` (具体端口根据 Vite 分配而定)

## 常用命令

在根目录执行：

| 命令 | 描述 |
|---------|-------------|
| `npm run dev` | 并行启动前后端开发服务器 |
| `npm run build` | 构建前端生产环境打包文件 |
| `npm run dev:server` | 仅启动后端 Koa 服务器（借助 nodemon 热重载） |
| `npm run dev:client` | 仅启动前端 Vite 开发服务器 |

## 目录结构
```text
TeamUp/
├── client/                 # 前端 Vue3 项目
│   ├── src/
│   │   ├── components/     # 全局及可复用组件
│   │   ├── router/         # 路由配置
│   │   ├── stores/         # Pinia 状态管理
│   │   ├── styles/         # 全局样式与 CSS 变量
│   │   ├── utils/          # 工具类（如 axios 封装 request.ts）
│   │   └── views/          # 页面视图模块（主页、比赛、榜单、个人中心等）
│   ├── package.json
│   └── vite.config.ts
├── src/                    # 后端 Koa 项目
│   ├── action/             # 路由与控制器逻辑 (API 接口)
│   ├── db/                 # 数据库连接池与 schema
│   ├── middleware/         # Koa 中间件 (如 JWT 验证中间件)
│   └── util/               # 后端工具类
├── app.js                  # 后端入口文件
└── package.json            # 根目录依赖
```

## 贡献指南

1. **分支管理**：建议使用 `feature/xxx` 进行特性开发，`bugfix/xxx` 修复问题。
2. **提交规范**：请在提交代码前确保没有 TypeScript 和 Eslint 错误。
3. **安全提醒**：涉及 API 的增删改查时，请注意 `src/middleware/auth.middleware.js` 中的权限控制，区分 Admin、Editor 和常规 Member。
