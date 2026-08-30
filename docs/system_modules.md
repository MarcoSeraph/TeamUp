# TeamUp 系统模块与功能规约文档 (System Modules Specification)

TeamUp 是一个专为业余足球俱乐部打造的会员制管理系统，提供从球员注册、比赛发布到报名排队、战术阵容摆放、赛后数据统计以及队服体能管理的一站式解决方案。

本文档根据当前项目的实际架构与代码实现，真实整理出系统目前支持的所有功能模块、数据库设计及各模块的详细功能支持情况。

---

## 1. 系统架构概述

系统采用**前后端分离**架构，主要技术栈如下：
- **前端**: Vue 3 (Composition API) + TypeScript + Vant 4 + Pinia + Vue Router，支持深色模式与玻璃拟态 (Glassmorphism) 卡片，适配移动端优先的交互体验。
- **后端**: Node.js + Koa.js (带自定义 Action 扫描路由)，使用 JWT 进行身份认证。
- **数据库**: MySQL 8.0+，使用 `mysql2/promise` 连接池。

### 目录结构参考
- 后端主要路由控制器在 [src/action/](file:///Users/cenliambenu/personal-project/TeamUp/src/action) 下。
- 数据库初始化脚本在 [db/init.sql](file:///Users/cenliambenu/personal-project/TeamUp/db/init.sql)，更新迁移脚本在 [src/db/migrate.js](file:///Users/cenliambenu/personal-project/TeamUp/src/db/migrate.js)。
- 前端页面视图主要在 [client/src/views/](file:///Users/cenliambenu/personal-project/TeamUp/client/src/views) 下。

---

## 2. 数据库设计 (Schema)

数据库 `teamup` 中目前包含以下 **7 个核心数据表**，结构设计如下：

### 2.1 用户表 `user`
存储球员账号信息、常驻球衣号码、身体指标（身高、体重、尺码）以及系统权限角色。
- `id`: `INT UNSIGNED AUTO_INCREMENT` (主键)
- `username`: `VARCHAR(50)` (登录名，唯一)
- `password_hash`: `VARCHAR(255)` (Bcrypt 加密密码)
- `nickname`: `VARCHAR(50)` (球场昵称)
- `phone`: `VARCHAR(20)` (手机号)
- `avatar_url`: `VARCHAR(500)` (头像路径)
- `position`: `VARCHAR(255)` (首选位置，支持逗号分隔的多个位置，如 `GK,CB,ST`)
- `jersey_number`: `INT UNSIGNED` (常驻球衣号码，带唯一索引，0-999)
- `age`: `INT UNSIGNED` (年龄)
- `height`: `INT UNSIGNED` (身高，cm)
- `weight`: `DECIMAL(5,2)` (体重，kg)
- `shirt_size`: `VARCHAR(10)` (球衣尺码，如 `S/M/L/XL/XXL/3XL/4XL`)
- `ability_tier`: `ENUM('A','B','C','D')` (实力评级：A=核心/王牌，B=优秀，C=普通，D=新手)
- `role`: `ENUM('admin','captain','editor','member','pending')` (系统角色，默认为 `pending`)

### 2.2 比赛/活动表 `match`
记录俱乐部发起的各项活动与比赛。
- `id`: `INT UNSIGNED AUTO_INCREMENT` (主键)
- `title`: `VARCHAR(100)` (比赛标题)
- `match_date`: `DATETIME` (比赛开始时间)
- `end_time`: `DATETIME` (比赛结束时间)
- `location`: `VARCHAR(200)` (场地地点)
- `max_players`: `INT UNSIGNED` (人数上限，默认 22 人)
- `cost_per_person`: `DECIMAL(10,2)` (人均费用)
- `description`: `TEXT` (备注说明)
- `status`: `ENUM('open','full','closed','cancelled')` (状态：open-报名中，full-已满员，closed-已结束，cancelled-已取消)
- `type`: `ENUM('friendly','league','cup')` (比赛类型：friendly-友谊赛，league-联赛，cup-杯赛)
- `creator_id`: `INT UNSIGNED` (创建人ID)

### 2.3 接龙报名表 `attendance`
维护每场比赛的接龙名单，支持候补排队。
- `id`: `INT UNSIGNED AUTO_INCREMENT` (主键)
- `match_id`: `INT UNSIGNED`
- `user_id`: `INT UNSIGNED`
- `status`: `ENUM('confirmed','waiting','cancelled')` (报名状态：confirmed-已确认，waiting-候补，cancelled-已取消)
- `queue_order`: `INT UNSIGNED` (候补序列号，0 表示已确认，1+ 表示排队顺序)
- `guests_count`: `INT UNSIGNED` (携带外挂/嘉宾数量，仅友谊赛支持)
- `signed_at`: `DATETIME` (接龙时间)

### 2.4 战术阵容表 `lineup`
管理每场比赛的战术阵容，支持草稿与发布工作流。
- `id`: `INT UNSIGNED AUTO_INCREMENT` (主键)
- `match_id`: `INT UNSIGNED`
- `set_number`: `TINYINT UNSIGNED` (阵容小节，1-3 表示第一套/第二套/第三套阵容)
- `formation`: `VARCHAR(10)` (阵型，如 `4-4-2`, `3-5-2`, `3-2-2`)
- `team_size`: `TINYINT UNSIGNED` (球队人数制：8 人制或 11 人制)
- `status`: `ENUM('draft','published')` (草稿/已发布)
- `notes`: `TEXT` (战术备注)
- `created_by`: `INT UNSIGNED` (创建人ID)
- `published_at`: `DATETIME` (发布时间)

### 2.5 阵容球员位置表 `lineup_player`
记录具体球员在战术板上的坐标和位置标签。
- `id`: `INT UNSIGNED AUTO_INCREMENT` (主键)
- `lineup_id`: `INT UNSIGNED`
- `user_id`: `INT UNSIGNED`
- `pos_x`: `DECIMAL(5,2)` (X轴坐标，0-100% 相对球场比例)
- `pos_y`: `DECIMAL(5,2)` (Y轴坐标，0-100% 相对球场比例)
- `position_label`: `VARCHAR(10)` (战术板位置标识，如 `GK`, `CB`, `ST`)
- `jersey_number`: `INT UNSIGNED` (球员当时球衣号码快照)

### 2.6 赛后球员单场数据表 `match_player_stats`
记录球员在每场比赛的具体数据表现。
- `id`: `INT UNSIGNED AUTO_INCREMENT` (主键)
- `match_id`: `INT UNSIGNED`
- `user_id`: `INT UNSIGNED`
- `goals`: `INT UNSIGNED` (单场进球数)
- `assists`: `INT UNSIGNED` (单场助攻数)

### 2.7 队费财务表 `finance`
记录俱乐部的每一笔资金流动。
- `id`: `INT UNSIGNED AUTO_INCREMENT` (主键)
- `match_id`: `INT UNSIGNED` (关联的比赛，可为空)
- `type`: `ENUM('income','expense')` (类型：income-收入，expense-支出)
- `amount`: `DECIMAL(10,2)` (金额)
- `description`: `VARCHAR(200)` (备注说明)
- `operator_id`: `INT UNSIGNED` (操作人用户ID)

---

## 3. 基于角色的权限访问控制 (RBAC)

系统目前包含 5 种角色，通过鉴权中间件在接口层进行强制验证：

| 角色 (`role`) | 对应中文身份 | 核心权限与职责 |
| :--- | :--- | :--- |
| **`admin`** | 管理员/主理人 | 拥有系统的最高权限。可执行**用户审核与角色调整**、修改球衣号、管理队服体能数据、发起/编辑比赛、录入数据以及设计/发布所有比赛的阵容。 |
| **`captain`** | 队长 | 主要职责是战术统筹。可管理比赛的**战术板与阵容设计**（支持设计和发布 1-3 套阵容、使用智能分组）、分配或修改球员常驻球衣号码。 |
| **`editor`** | 数据记录员 | 侧重行政与数据统计。可**发起和修改比赛**、**录入/更新赛后数据**（进球与助攻）、**管理球员队服及体测数据**（身高/体重/尺码）。 |
| **`member`** | 普通队员 | 拥有基础的查看与活动交互权限。可查看系统首页与比赛、**参与比赛报名接龙**、取消报名、查看积分榜/射手榜/出勤榜、以及查看教练组已发布的阵容战术。 |
| **`pending`** | 待审核用户 | 账号刚注册后的初始状态，被限制在**锁屏界面**，无法查看任何比赛或使用任何系统功能，直到管理员审核并授予其正式角色。 |

---

## 4. 各模块功能明细

### 4.1 会员及权限模块 (Member & Auth)
- **注册/登录工作流**：支持基本信息注册，包含用户名、密码、常驻球衣号、年龄、手机号及踢球位置。登录时系统发放带有过期时间的 JSON Web Token (JWT)。
- **待审核锁屏机制**：若用户状态为 `pending`，前端将拦截路由至锁屏页，禁止进入主应用，以此防止俱乐部外人员窃取内部赛事和财务信息。
- **个人信息自助更新**：球员可在个人中心上传自定义头像（系统支持最大 2MB 限制的 base64 转换上传）、修改姓名昵称、手机号及首选踢球位置。
- **密码自主修改**：支持在个人中心修改登录密码（需要验证旧密码）。

### 4.2 比赛活动模块 (Match & Event)
- **多赛事类型支持**：发起活动时可选择友谊赛（Friendly）、联赛（League）、杯赛（Cup）。
- **活动创建与编辑**：非 member 用户可以新建赛事。发起人有权对比赛的时间、地点、人均费用、人数上限及说明随时进行修改。
- **自动截止/关闭**：后端内置了“自动结束”机制。在查询比赛列表或详情时，系统判断若当前时间超出比赛结束时间（若无结束时间，则默认为开始时间后 2 小时）达 **1 小时**，会自动更新数据库将比赛状态变更为 `closed`（已结束），此时停止报名且无法再进行接龙。

### 4.3 报名接龙与自动候补模块 (Roster Signup & Waitlist)
- **一键报名接龙**：球员可以在比赛详情页一键报名参赛。
- **外挂/嘉宾携带 (仅友谊赛)**：为了解决业余俱乐部可能人数不足的问题，在**友谊赛**中，球员报名时可以输入携带的嘉宾人数（如携带 1 或 2 人），这部分名额会一同被计入比赛已占用人数。联赛/杯赛则不支持带嘉宾。
- **自动候补排队**：如果已确认人数加上新报名人数（含携带嘉宾）超过了比赛的最大名额上限（`max_players`），新报名用户会被放入候补队列（状态变为 `waiting`，并累加候补序号 `queue_order`）。
- **请假自动递补机制**：
  - 如果一个 `confirmed` 状态的球员“请假”（取消报名），系统会自动寻找该场比赛中 `queue_order` 排名第 1 的候补球员，将其自动转为 `confirmed`（已确认），并将该候补成员的 `queue_order` 置为 0。
  - 触发自动递补后，系统会重新检查已确认人数。若确认人数小于上限，比赛状态会从“已满员 (`full`)”自动回退为“报名中 (`open`)”。

### 4.4 战术板与阵容管理模块 (Visual Lineups & Tactical Board)
- **多套阵容并行**：单场比赛最多支持配置 3 套节次阵容（Set 1, Set 2, Set 3），可在页面灵活切换。
- **可视化拖拽足球场**：使用 Canvas 或 CSS 模拟真实足球场。仅队长和管理员可以执行拖拽。可以任意将已确认报名的球员分配至场上任意坐标，微调 X, Y 百分比轴。
- **阵型和人数预设**：支持 8 人制和 11 人制。提供多种常用阵型模板（如 4-4-2, 3-5-2, 4-3-3, 3-2-2 等），一键应用会使场上人员自动在预设阵型位置中重置对齐。
- **战术备注**：支持为主力阵容填写独立的战术部署说明，发布后全员可见。
- **Server-Sent Events (SSE) 实时广播**：系统内置了实时推送中枢 [sseManager.js](file:///Users/cenliambenu/personal-project/TeamUp/src/util/sseManager.js)。当队长/管理员将某个小节的阵容状态从“草稿 (draft)”点击“发布 (published)”时，系统会自动利用 SSE 协议，给所有该场比赛**已确认参赛**的球员推送实时横幅通知。
- **智能分组 (Smart Auto-Grouping) 算法**：
  - 支持将本场已确认参赛的球员，一键自动平分成 2 组（Set 1, Set 2）或 3 组（Set 1, Set 2, Set 3）。
  - **守门员预先分配**：算法首先提取踢球位置包含 `GK` 的球员，按实力等级从高到低排序，平均分发至各个小队作为守门员；
  - **实力值蛇形 draft (Snake Draft)**：其余非守门员按实力评级（A、B、C、D 级）从高到低排列，以“蛇形顺序”（如 A 队 -> B 队 -> C 队 -> C 队 -> B 队 -> A 队）轮流派发到各队，最大程度确保各组实力均衡。
  - **自动落位**：分组完成后，系统自动匹配 8 人制 “3-2-2” 默认位置模板，将组内球员对应的坐标、位置标签保存为阵容草稿。

### 4.5 个人与俱乐部榜单模块 (Leaderboard & Stats)
- **个人数据汇总与生涯明细**：球员个人主页可查看其在俱乐部的生涯汇总数据（进球数、助攻数、累计参赛场次、有统计数据的场次）。同时可以查阅所有单场高光记录（即有进球或助攻的具体赛事明细）。
- **赛后单场统计录入**：比赛结束后，管理员或记录员（`editor`）可选择“数据录入”，系统会列出本场确认参赛的名单，支持使用加减计数器快速录入每位球员的单场进球数与助攻数，数据支持覆盖更新（ON DUPLICATE KEY UPDATE）。
- **俱乐部三大荣誉榜**：
  - **金靴榜 (Golden Boot)**：以俱乐部所有成员累计进球数由高到低排名（只显示进球数 > 0 的人）。
  - **助攻王 (Assist King)**：以俱乐部所有成员累计助攻数由高到低排名（只显示助攻数 > 0 的人）。
  - **出勤率/铁人榜 (Attendance)**：计算球员出勤场数占俱乐部“所有已结束/闭关比赛”总数的比例，降序排行。
  - 所有榜单均可在页面顶部按比赛类型（友谊赛、联赛、杯赛、全部）进行切换过滤。

### 4.6 队服与体测数据模块 (Uniform & Sizing)
- **体测与尺码收集**：管理员或记录员（`editor`）可以统一维护球员的队服征订体测账本，包括**身高**（限制 50 - 250cm）、**体重**（限制 20 - 200kg）以及球衣尺码（`S` / `M` / `L` / `XL` / `XXL` / `3XL` / `4XL`）。
- **参赛活跃度辅助判断**：列表会根据接龙记录，自动联表查出每个球员的**“最近一次参赛时间”**。用于在团购队服时，辅助判定该球员近期是否活跃，防止给长期僵尸用户订购多余装备。
- **快捷搜索与号码排序**：全队信息默认按照球衣号码从小到大升序排序，支持输入球员姓名或昵称进行模糊搜索定位。
- **双端响应式**：大屏幕下（如 iPad 或 PC 端）呈现多列宽表展示，小屏手机下自动转换为卡片展示。

### 4.7 财务账本模块 (Finance Ledger)
- **队费财务账目 (后端支持)**：支持录入财务记录，支持 `income`（收入，如收队费、赞助）或 `expense`（支出，如场地费、球包折旧），可关联具体某场比赛，并记录记账操作人。
- **队费收支概览 (后端支持)**：自动汇总统计总收入、总支出，并实时计算剩余可用队费净余额。
- **现状说明**：该模块数据库表结构及后端 API（[finance.action.js](file:///Users/cenliambenu/personal-project/TeamUp/src/action/finance.action.js)）已开发就绪，**目前前端尚无对应的交互 UI 页面**，属于后端完备、前端待接入的状态。
