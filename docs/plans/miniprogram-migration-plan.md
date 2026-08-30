# Implementation Plan: TeamUp 微信小程序迁移（uni-app）

> 创建时间：2026-08-30 19:15
> 修订 v2：2026-08-30（依据 planning-and-task-breakdown 技能重构执行结构：①「阶段大块」拆为带验收标准/验证命令/依赖/涉及文件/规模的任务；②登录闭环从原阶段 3 提前到页面平移之前（理由见架构决策 A6）；③页面按垂直切片逐页成任务；④拍板项转为 Open Questions 并绑定截止任务；⑤风险表格化。**范围、选型、已确认拍板结论均不变**）
> 修订 v1：2026-08-30 19:36（代码库复核；新增拍板项「老账号绑定」「战术组件归属」）
> 状态：范围与意图已确认（interview-me 收口）；本版为执行结构重构，待人工过目后执行
> 关联文档：`docs/miniprogram_launch_checklist.md`（上线配套：账号/服务器/域名/备案/成本；本计划只管**代码迁移**）

## Overview

用 uni-app（Vue 3 语法）把 TeamUp 重写为微信小程序，替换现有 H5；第一版必须包含战术板。用户是业余球队的队员和管理者，直接在微信里使用。动机：队员都在微信里，H5 链接没人打开。成功标准：小程序过审上线；队里人日常在微信里看赛程、排阵容、画战术板，手机端体验不劣于现有 H5。

**边界（已确认，不做的事）**：不维护 H5 双端共存；不做微信支付；暂不上对象存储（图片继续存自己服务器磁盘）；不做需要企业资质的功能（球队动态、评论等社区属性）；不做多指手势（pinch 等新增交互，v1 对齐现状单指拖拽）。

## Architecture Decisions

- **A1 框架**：uni-app（Vue 3 + Vite + TS 的 CLI 工程，非 HBuilderX）。理由：Vue 3 SFC 语法与现有代码最接近；Pinia、TS、vitest 原生支持，`stores/`、`hooks/` 大部分原样平移；CLI 工程接入现有 vite 工具链。否决项：Taro（React 系主导）、原生 WXML（丢光组件与语法积累）、保持 H5（入口问题未解决，已排除）。
- **A2 UI 库**：wot-design-uni（API 风格最接近 Vant）；备选 uni-ui。锁定版本，升级前跑全量测试 + 真机回归。
- **A3 后端不动大架构**：Koa 保留，改动收敛为登录层新增 + SSE 旁挂 WebSocket，均为增量；旧接口与 SSE 通道在 H5 归档前不下线。
- **A4 头像上传后端不动**：`auth.action.js:240` 为 base64 JSON（非 multipart），`app.js:35` 已设 `jsonLimit: '5mb'`，小程序端 `wx.request` 直接发 JSON 复用 `/api/auth/upload-avatar`。
- **A5 约束**：个人主体（无支付、无 web-view、无手机号获取、UGC 类目受限）；主包 2MB 上限需分包。
- **A6 执行顺序：登录闭环提前（v2 调整）**。原计划先平移 12 页再做登录，但所有页面验证都需要真实 JWT（原阶段 1 样板页验证需手动注入 token，阶段 2「每页功能对齐 H5」在无登录态下不成立）。改为 Phase 2 完成登录闭环后，Phase 3 每页都是「真登录 → 请求 → 渲染」的垂直切片，可独立验收；同时老账号绑定这一数据层风险提前暴露。Task 2.1/2.2 为纯后端，可与 Phase 0/1 并行，不增加关键路径。

## 现状盘点（代码扫描结论，2026-08-30 —— 任务拆分依据）

**技术栈**：前端 Vue 3.5 + TS + Vite + Pinia + vue-router + Vant 4 + axios + postcss-px-to-viewport（375 基准）；后端 Koa 3 + MySQL2 + JWT；测试 vitest（前后端）。

| 扫描项 | 结论 | 含义 |
|---|---|---|
| axios 引用 | 仅 `client/src/utils/request.ts` 一处 | 换一次请求封装全站生效（Task 1.2） |
| DOM/localStorage | localStorage 在 5 个基础设施文件：`App.vue`、`composables/useSSE.ts`、`stores/user.ts`、`utils/request.ts`、`router/index.ts`；浏览器 API 另有 `ProfilePage.vue`（`<input type="file">` + `FileReader`，W3）、`PlayerCircle.vue`（`getBoundingClientRect`，W1）、`App.vue`（`<component :is>`） | 逻辑层可直接平移；views 层浏览器 API 仅头像上传一处，其余落在 W1 与基础层替换内 |
| SVG | `FootballPitch.vue`、`PlayerCircle.vue`，被 `TacticalBoardPage`（编辑）与 `LineupViewPage.vue:52`（只读，`:interactive="false"`）两个页面引用 | canvas 重写不限于战术板页，组件归属需拍板（OQ-3） |
| Vant 组件 | 约 24 种、200+ 处，大头是 icon(68)/field(31)/button(30)/popup(13)/nav-bar(10) | 整库替换 + 函数式 API（`showToast`/`showNotify`）同步替换（Task 1.4 + Phase 3） |
| 实时通知 | `useSSE.ts` 用 EventSource 收 `lineup_published` | 小程序无 EventSource，必须改 WebSocket 或轮询（Phase 4） |
| 页面 | 14 个页面，7 个目录（home 1 / match 3 / lineup 3 / stats 1 / profile 1 / login 2 / admin 3） | 映射到 `pages.json` + 分包（第五节） |

**总判断**：架构不需要推翻，语言不用换（TS/JS 全程保留）。变的是渲染层与运行时 API；重写点为战术板（W1）、SSE（W2）、头像选择上传（W3）三处。

## 改动清单（任务引用基准）

### ① 原样平移（不动）
后端全部业务代码（auth/lineup/player/match/uniform action 的业务逻辑）、`db/`、前端 `stores/`、`hooks/` 业务逻辑、TS 类型、vitest 测试用例。边界说明：`useMatchDetail` / `useMatchCreate` / `usePlayerManagement` / `useMatchStatsRecorder` 等 hooks import 了 vant 函数式 API，随 Task 1.4 一并替换；`useTacticalBoard` 是纯逻辑（手势在组件层），其测试可在 Node 直跑；`stores/user.ts` 换 storage 后测试需 uni 全局 stub（Task 0.2）。

### ② 一换一替换（R1–R5）

| # | 现在 | 换成 | 改动面 | 落地任务 |
|---|---|---|---|---|
| R1 | axios（`utils/request.ts`） | `uni.request` 封装（baseURL / token header / 统一错误） | 1 个文件 | 1.2 |
| R2 | vue-router（`router/index.ts`） | `pages.json` + uni 路由 API；页面级守卫（登录 + 角色：member 不可进比赛创建页 `router/index.ts:112`，admin 三页限 admin）；回跳目标由 query 改 storage | 14 页路径映射 + 跳转调用点 | 1.3（配置+守卫）+ Phase 3（各页调用点） |
| R3 | Vant 4 | wot-design-uni | 模板组件标签 + TS 函数式调用 | 1.4（函数式）+ Phase 3（模板） |
| R4 | localStorage（`App.vue`/`useSSE.ts`/`stores/user.ts`/`utils/request.ts`） | `uni.setStorageSync` / `uni.getStorageSync` | 4 个文件 | 0.2（stub）/ 1.1（封装+user store）/ 4.2（useSSE→useWS）/ 1.2（request） |
| R5 | postcss-px-to-viewport | rpx 单位（375 基准下 px × 2 = rpx，脚本批量换算）；`UniformStatsPage.vue` 被 `postcss.config.cjs` exclude，未参与过 vw 换算，需按 375 设计单独复核后转 | 全部样式，机械换算 | 3.0（脚本）+ Phase 3（各页执行） |

### ③ 重写（W1–W3）

| # | 对象 | 方案 | 落地任务 |
|---|---|---|---|
| W1 | 战术板：`FootballPitch.vue` + `PlayerCircle.vue`（SVG），被 `TacticalBoardPage`（编辑）与 `LineupViewPage`（只读）共用；手势在组件层（pointer 事件），`useTacticalBoard` 纯逻辑可复用 | canvas 2d 绘制球场与球员节点；pointer → touch 事件（自做命中检测与拖拽，对齐现状单指，多指不做）；组件归属见 OQ-3 | 5.1 spike / 5.2 只读 / 5.3–5.4 编辑 |
| W2 | 实时通知：`useSSE.ts` + 后端 `/api/lineup/events`（SSE） | WebSocket：`wx.connectSocket` + Koa 挂 ws 库（同一 HTTP server upgrade），事件语义保持 `connected` / `lineup_published`，token 沿 query 传递；降级方案为轮询。**SSE 通道保留至 H5 归档后再下线**：过渡期 `lineup.action.js:387` 的 notify 处双写 SSE + WS | 4.1 / 4.2 |
| W3 | 头像选择上传：`ProfilePage.vue:135` 的 `<input type="file">` + `FileReader.readAsDataURL` → base64 JSON | `uni.chooseImage`/`chooseAvatar` 取临时路径 → `FileSystemManager.readFile` 转 base64 → 复用现有 `/api/auth/upload-avatar`（后端不动） | 3.9 |

### ④ 新增

- **登录**：`wx.login` code → 后端 `code2Session` 换 openid → 查/绑定/建用户 → 签发自有 JWT。后端在 `auth.action.js` 增加 `/api/auth/wx-login`；migration：`user` 加 `openid` VARCHAR + 唯一索引，并处理 `username` / `password_hash` NOT NULL 约束（`db/init.sql:14-15`）——自动建号用 `wx_<openid>` 占位 username + 随机密码 hash。**老账号绑定**（OQ-2）：现有队员均有 username/password 账号，openid 查不到不能直接建新号，首次登录提供「绑定已有账号」；`phone` 可空且未验证，不作匹配键。**审批流**：自动建号沿用 register 的 `role: 'pending'`（`auth.action.js:87`），小程序内需 pending 引导页 + 队长/管理审批入口。头像昵称采用「头像昵称填写能力」（`open-type="chooseAvatar"` + `input type="nickname"`）——注意 `getUserProfile` 已收紧。
- **工程**：`manifest.json`（appid）、`pages.json`（页面 + tabBar + 分包）、微信开发者工具。
- **域名与资源**：API 域名加入 request 合法域名（checklist 已规划）。**图片 URL 绝对化**：库里存相对路径（`/uploads/...`），小程序 `<image>` 需完整 https URL——封装 `resolveAssetUrl` 工具（Task 1.2）；`<image>` 组件本身不受 downloadFile 域名白名单约束，无需额外配置。

## 页面映射（14 页）

| 现页面 | 小程序路径 | 归属 |
|---|---|---|
| home/HomePage | `pages/home/index` | 主包（tabBar：首页） |
| match/MatchListPage | `pages/match/list` | 主包（tabBar：比赛） |
| match/MatchDetailPage | `pages/match/detail` | 主包 |
| match/MatchCreatePage | `pages/match/create` | 主包 |
| lineup/LineupViewPage | `pages/lineup/view` | 主包（若 OQ-3 拍板「查看页进分包」则调整） |
| lineup/LineupHistoryPage | `pages/lineup/history` | 主包 |
| stats/LeaderboardPage | `pages/stats/leaderboard` | 主包（tabBar：数据） |
| profile/ProfilePage | `pages/profile/index` | 主包（tabBar：我的） |
| lineup/TacticalBoardPage | `pagesTactical/lineup/board` | **分包**（资源大头；canvas 组件归属见 OQ-3） |
| admin/MatchStatsRecordPage | `pagesAdmin/admin/match-stats` | **分包** |
| admin/PlayerManagementPage | `pagesAdmin/admin/players` | **分包** |
| admin/UniformStatsPage | `pagesAdmin/admin/uniform-stats` | **分包** |
| login/LoginPage | `pages/login/index` | 主包（改 wx.login 静默 + 补资料，Task 2.3） |
| login/RegisterPage | 视登录改造结果：可能并入 LoginPage 的补资料流程 | Task 2.3 内拍定（OQ-4） |

> tabBar 提议为：首页 / 比赛 / 数据 / 我的（4 个，与现 H5 一致）；阵容从比赛详情进入。**待拍板（OQ-1）**。

---

## Task List

> 任务规模：S = 1–2 文件，M = 3–5 文件，L = 5+ 文件（禁止）。每个任务 = 一个可独立实现、测试、验证的会话。

### Phase 0: 工程底座

#### Task 0.1: 创建 uni-app 脚手架与页面骨架（M）

**描述：** 新建 `client-mp/`（uni-app vite-ts CLI 模板，`client/` H5 保留至过审后归档）。配置 `manifest.json`（appid 先留测试位）、`pages.json`（第五节全部 14 页路径占位 + tabBar 四页 + 两个分包壳）、4 个 tab 空页。**前置：OQ-1（tabBar）与 OQ-3（战术组件归属）须在本任务开工前拍板**；未拍板则按提议值占位，拍板后调整 `pages.json` 成本极低。

**验收标准：**
- [ ] 微信开发者工具加载 `client-mp/dist/build/mp-weixin` 无报错，4 个 tab 可切换
- [ ] `pages.json` 含第五节全部页面路径与两个分包（pagesTactical / pagesAdmin）
- [ ] `client/` 目录未做任何修改

**验证：**
- [ ] `cd client-mp && npm run dev:mp-weixin` 编译通过，开发者工具手测 tab 切换
- [ ] 手动检查：分包路径在开发者工具内可跳转到空页

**依赖：** OQ-1、OQ-3（或接受占位后补调）
**涉及文件：** `client-mp/*` 全新工程（package.json / manifest.json / pages.json / src/pages 四个 tab 壳 / App.vue 骨架）
**规模：** M

#### Task 0.2: vitest 跨端基建（S）

**描述：** 在 `client-mp` 配置 vitest + uni 全局 stub（tests setup 文件，mock `uni.getStorageSync`/`setStorageSync` 等），使依赖 `uni.*` 的代码可在 Node 直跑。为 Task 1.1 的 user store 迁移铺路。

**验收标准：**
- [ ] `client-mp` 下 vitest 可运行并给出通过结果（含一个使用 uni stub 的冒烟用例）
- [ ] stub 覆盖 Task 1.1/1.2 需要的 API 清单（storage / request 相关）

**验证：**
- [ ] `cd client-mp && npm run test`

**依赖：** Task 0.1
**涉及文件：** `client-mp/vitest.config.ts`（ADD）、`client-mp/tests/setup.ts`（ADD）、`client-mp/package.json`（MODIFY）
**规模：** S

### ✅ Checkpoint: 工程底座
- [ ] 开发者工具跑空壳成功，4 tab 切换正常
- [ ] vitest 在 client-mp 跑通
- [ ] OQ-1 / OQ-3 已拍板（或明确接受占位）

---

### Phase 1: 基础设施四件套

#### Task 1.1: R4 storage 封装 + user store 平移（S）

**描述：** 新建 `utils/storage.ts`（封装 `uni.getStorageSync`/`setStorageSync`，集中管理 key 常量），平移 `stores/user.ts`（token / userInfo 读写换 uni storage），平移并修正其测试。

**验收标准：**
- [ ] `stores/user.ts` 及新代码中无 `localStorage` / `window` 引用（grep 为空）
- [ ] user store 测试在 uni stub 下全绿，行为与 H5 版一致（登录/登出/角色字段）

**验证：**
- [ ] `cd client-mp && npm run test -- -t "user"`
- [ ] `grep -rn "localStorage" client-mp/src` 为空

**依赖：** Task 0.2
**涉及文件：** `client-mp/src/utils/storage.ts`（ADD）、`client-mp/src/stores/user.ts`（平移）、`client-mp/src/stores/__tests__/user.test.ts`（平移）
**规模：** S

#### Task 1.2: R1 请求封装 + 图片 URL 绝对化（M）

**描述：** 平移 `utils/request.ts` 为 `uni.request` 封装：baseURL / token header（从 storage 读）/ 统一错误处理（toast）/ 401 行为对齐 H5 现状。新建 `resolveAssetUrl` 工具（相对 `/uploads/...` → 完整 https URL），含单测。

**验收标准：**
- [ ] 携 token 请求现有接口成功；401 处理与 H5 行为一致
- [ ] `resolveAssetUrl` 单测覆盖：相对路径、已是绝对 URL、空值三类输入

**验证：**
- [ ] `cd client-mp && npm run test -- -t "request"`
- [ ] 手动：以真实登录 token 在开发者工具请求 `/api/auth/profile` 类接口成功

**依赖：** Task 1.1
**涉及文件：** `client-mp/src/utils/request.ts`（平移重写）、`client-mp/src/utils/asset.ts`（ADD）+ 测试
**规模：** M

#### Task 1.3: R2 路由配置与页面级守卫（M）

**描述：** `pages.json` 正式化（第五节映射；OQ-3 结论落地）。新建页面级守卫工具 `utils/guard.ts`：登录校验 + 角色校验（member 不可进比赛创建页、admin 三页限 admin，对齐 `router/index.ts:112` 现状），未登录跳登录页且回跳目标存 storage（替代原 query 方案）。新建跳转封装 util（统一 navigateTo/redirectTo/reLaunch + tabBar switchTab），**各页调用点的替换在 Phase 3 逐页任务内完成**。

**验收标准：**
- [ ] 未登录访问受限页 → 跳登录页；登录后回跳原目标（storage 传递）
- [ ] member 访问比赛创建页被拒；admin 三页非 admin 被拒
- [ ] `pages.json` 与第五节映射一致（含 OQ-3 结论）

**验证：**
- [ ] `cd client-mp && npm run test -- -t "guard"`
- [ ] 开发者工具手测：改 storage 角色/清 token，验证三种守卫路径

**依赖：** Task 1.1、Task 0.1（OQ-3 已拍板）
**涉及文件：** `client-mp/src/pages.json`（MODIFY）、`client-mp/src/utils/guard.ts`（ADD）、`client-mp/src/utils/nav.ts`（ADD）+ 守卫测试、`App.vue`（onLaunch 骨架）
**规模：** M

#### Task 1.4: R3 wot-design-uni 接入 + hooks 函数式 API 替换（M）

**描述：** 安装并锁定 wot-design-uni 版本；对 `client/src/views/**/hooks/*.ts` 与 `composables/` 中 grep 到的 vant 函数式调用（`showToast`/`showNotify` 等，预计 useMatchDetail / useMatchCreate / usePlayerManagement / useMatchStatsRecorder 等 4–6 个文件）替换为 wot 的函数式 API，同步修测试。**模板中的组件标签替换不在本任务**（随 Phase 3 各页）。

**验收标准：**
- [ ] `client-mp` 的 TS/hooks 层无 vant import（grep 为空）
- [ ] 被替换 hooks 的测试全绿（mock 断言跟随新 API）

**验证：**
- [ ] `cd client-mp && npm run test`
- [ ] `grep -rn "from 'vant'" client-mp/src` 为空

**依赖：** Task 0.2（测试基建）
**涉及文件：** `client-mp/package.json`（MODIFY）、`client-mp/src/views/*/hooks/*.ts` 及其 `__tests__`（以 grep 结果为准）
**规模：** M（文件数可能 >5 但均为机械替换，一个会话可完成；如超时则按 hooks 逐个拆分会话）

### ✅ Checkpoint: 基础设施
- [ ] 请求封装真实接口跑通（带 token）
- [ ] 守卫三种路径手测通过
- [ ] hooks 层测试全绿、无 vant 残留
- [ ] 样板验证：用 ProfilePage 骨架走通「读 token → 请求 → 渲染 → toast」（不要求页面完整）

---

### Phase 2: 登录闭环（纯后端部分可与 Phase 0/1 并行启动）

#### Task 2.1: 后端 wx-login 接口 + openid 迁移（M）

**描述：** migration：`user` 表加 `openid` VARCHAR + 唯一索引；处理 `username`/`password_hash` NOT NULL（`db/init.sql:14-15`）——自动建号用 `wx_<openid>` 占位 username + 随机密码 hash。`auth.action.js` 新增 `/api/auth/wx-login`：code2Session → openid 查用户 → 查到签发 JWT / 查不到返回「待绑定」标记（建号与绑定分支由 2.2/2.3 消费）。沿用 register 的 `role: 'pending'`（`auth.action.js:87`）。旧密码登录接口**不动**。

**验收标准：**
- [ ] 单测覆盖三分支：openid 已存在 → 签发 JWT；不存在 → 返回待绑定标记；code2Session 失败 → 明确错误
- [ ] pending 角色语义与 register 一致
- [ ] migration 可重复执行不报错（幂等或明确的一次性说明）

**验证：**
- [ ] `npm test -- -t "wx-login"`
- [ ] 手动：本地库执行 migration 后 `\desc user`（或等效）确认列与索引；curl 带测试 code 走通接口（code2Session mock 开关）

**依赖：** 无（纯后端，可与 Phase 0/1 并行）
**涉及文件：** `db/migrate_wx_login.sql`（ADD）、`src/db/migrate.js`（MODIFY）、`src/action/auth.action.js`（MODIFY）、`src/action/__tests__/`（ADD wx-login 测试）
**规模：** M

#### Task 2.2: 老账号绑定（M）——前置 OQ-2 拍板

**描述：** 按 OQ-2 结论实现绑定（推荐方案：首次登录输入老账号 username/password 绑定为主、管理端手填 openid 为辅）。校验：密码错误拒绝；openid 已被其他账号绑定给出明确提示；绑定成功后按老账号身份签发 JWT。`phone` 可空且未验证（`db/init.sql:17`），不作匹配键。

**验收标准：**
- [ ] 老账号绑定成功后，以其身份可见历史数据（对齐原阶段 3 验收）
- [ ] 错误密码 / openid 冲突两个失败路径有明确错误码
- [ ] 绑定接口有单测覆盖

**验证：**
- [ ] `npm test -- -t "bind"`
- [ ] 手动：用真实存量账号（密码绑定）走通并查历史数据

**依赖：** Task 2.1；OQ-2 拍板
**涉及文件：** `src/action/auth.action.js`（MODIFY）、`src/action/__tests__/`（ADD）、管理端辅助入口视 OQ-2 结论（可能涉及 `client/src/views/admin/`）
**规模：** M

#### Task 2.3: 前端登录闭环（M）

**描述：** App onLaunch 静默 `wx.login` → `/api/auth/wx-login`；LoginPage 承接三种态：正常登录（签发 token 入 storage）、待绑定（老账号绑定表单，消费 2.2）、pending（引导页，展示审批状态 + 队长/管理审批入口）。首次补资料用「头像昵称填写能力」（`open-type="chooseAvatar"` + `input type="nickname"`）。RegisterPage 去留在本任务拍定（OQ-4）。守卫（1.3）与本任务接通。

**验收标准：**
- [ ] 开发者工具 + 真机：全新用户走通 wx.login → 建号 → pending 引导
- [ ] 老用户绑定已有账号后进首页且历史数据可见
- [ ] token 落 uni storage，守卫据此放行/拦截
- [ ] H5 旧密码登录回归不受影响（后端旧接口未动）

**验证：**
- [ ] `cd client-mp && npm run test`
- [ ] 手动：开发者工具 + 真机各走一遍三条路径（新号 / 绑定 / pending）

**依赖：** Task 1.1、1.2、1.3、2.1、2.2
**涉及文件：** `client-mp/src/App.vue`（MODIFY）、`client-mp/src/pages/login/index.vue`（ADD，平移自 `client/src/views/login/LoginPage.vue`）、`client-mp/src/stores/user.ts`（MODIFY，登录动作）、`client-mp/src/utils/guard.ts`（接线）
**规模：** M

### ✅ Checkpoint: 登录闭环（人工复核点）
- [ ] 真机登录三条路径全通；老号绑定后历史数据可见
- [ ] 后端 `npm test` 全绿；H5（`cd client && npm run build && npm run test`）回归无破坏
- [ ] OQ-4（RegisterPage 去留）已拍定

---

### Phase 3: 页面垂直平移（登录闭环后逐页真数据验收）

> **共享任务模板**（下列每页任务均适用，条目内只写差异）：
> 平移 `client/src/views/...` 对应页面与 hooks → 模板组件标签换 wot-design-uni（对照改动清单② R3）→ 跳转调用点换 `utils/nav.ts`（R2）→ 守卫接线 → 样式跑 px→rpx 脚本（R5）。
> **统一验收：** 页面功能清单对照 H5 同页逐项过；无 vant / localStorage / vue-router 残留（grep）。
> **统一验证：** `cd client-mp && npm run test`；`npx vue-tsc --noEmit`；开发者工具 + 真机手测本页主流程（真登录态）。

#### Task 3.0: px→rpx 批量换算脚本（S）

**描述：** 写脚本对 `client/src` 样式批量 375→750 换算（px × 2 = rpx），输出 diff 供抽查。**`UniformStatsPage.vue` 被 `postcss.config.cjs` exclude、px 从未参与 vw 换算，单独按 375 设计复核后转**（在本脚本中用 exclude 清单区分）。

**验收标准：**
- [ ] 脚本对样本文件输出正确 diff；提供 --dry-run
- [ ] UniformStatsPage 走单独路径并有处理说明

**验证：** 脚本 dry-run 抽查 2–3 个关键页面
**依赖：** Task 0.1
**涉及文件：** `scripts/px-to-rpx.(m)js`（ADD）
**规模：** S

#### Task 3.1: 首页 HomePage（S）
**差异：** tab 页；依赖 `hooks/useHome.ts`。**依赖：** 2.3。**涉及：** `pages/home/index.vue` + `views/home/hooks/useHome.ts` 平移。

#### Task 3.2: 比赛列表 MatchListPage（S）
**差异：** tab 页；比赛 tag 展示。**依赖：** 2.3。**涉及：** `pages/match/list.vue` + `hooks/useMatchList.ts`。

#### Task 3.3: 比赛详情 MatchDetailPage（M）
**差异：** 含 `components/PlayerStatsDetail.vue`；底部按钮区；「查看阵容/战术板」入口本任务先置灰占位（Phase 5 后放开）。**依赖：** 3.2。**涉及：** `pages/match/detail.vue` + `hooks/useMatchDetail.ts` + `PlayerStatsDetail.vue` 平移。

#### Task 3.4: 比赛创建 MatchCreatePage（S）
**差异：** **角色守卫验证点**（member 拒绝）。**依赖：** 1.3、2.3。**涉及：** `pages/match/create.vue` + `hooks/useMatchCreate.ts`。

#### Task 3.5: 阵容查看页 LineupViewPage（M）
**差异：** 页面数据流与非 canvas 部分本任务完成；只读战术渲染（`:interactive="false"`，`LineupViewPage.vue:52`）由 Task 5.2 的 canvas 组件补齐后本页才算最终验收。若 OQ-3 拍板「查看页进分包」，本任务同步调 `pages.json` 与入口跳转。**依赖：** 2.3、OQ-3。**涉及：** `pages/lineup/view.vue` + `hooks/useLineupView.ts`。

#### Task 3.6: 阵容历史 LineupHistoryPage（S）
**依赖：** 2.3。**涉及：** `pages/lineup/history.vue` + `hooks/useLineupHistory.ts`。

#### Task 3.7: 数据榜 LeaderboardPage（S）
**差异：** tab 页。**依赖：** 2.3。**涉及：** `pages/stats/leaderboard.vue` + `hooks/useLeaderboards.ts`。

#### Task 3.8: 我的页 ProfilePage 基础（S）
**差异：** 不含头像上传（Task 3.9）。**依赖：** 2.3。**涉及：** `pages/profile/index.vue` 平移（去 `<input type="file">` 部分）。

#### Task 3.9: W3 头像选择上传（S）
**描述：** `uni.chooseImage`/`chooseAvatar` → `FileSystemManager.readFile` 转 base64 → 复用 `/api/auth/upload-avatar`（后端不动，A4）。替换 `ProfilePage.vue:135` 的浏览器 API 流。
**验收：** 真机选图 → 上传成功 → 头像刷新（`resolveAssetUrl` 生效，`<image>` 显示）。
**依赖：** 3.8、1.2。**涉及：** `pages/profile/index.vue`（MODIFY）。**规模：** S

#### Task 3.10: admin 比分记录 MatchStatsRecordPage（M）
**差异：** 分包 `pagesAdmin`；依赖 1.4 的 `useMatchStatsRecorder` 替换成果。**依赖：** 1.4、2.3。**涉及：** `pagesAdmin/admin/match-stats.vue` + `hooks/useMatchStatsRecorder.ts`。

#### Task 3.11: admin 球员管理 PlayerManagementPage（M）
**差异：** 分包；依赖 1.4 的 `usePlayerManagement` 替换成果。**依赖：** 1.4、2.3。**涉及：** `pagesAdmin/admin/players.vue` + `hooks/usePlayerManagement.ts`。

#### Task 3.12: admin 球衣统计 UniformStatsPage（M）
**差异：** 分包；px→rpx 走 3.0 的单独路径（曾被 postcss exclude）。**依赖：** 1.4、2.3、3.0。**涉及：** `pagesAdmin/admin/uniform-stats.vue` + `hooks/useUniformStats.ts`。

### ✅ Checkpoint: 页面平移
- [ ] 11 页功能对照 H5 逐项过（只读战术渲染与实时通知两处除外，各有后续任务）
- [ ] `npm run test` 与 `npx vue-tsc --noEmit` 全绿
- [ ] **主包体积预检 < 2MB**（微信开发者工具代码依赖分析）；若超，先查静态资源与组件归属
- [ ] H5 `client/` 未被修改

---

### Phase 4: 实时通知 SSE → WebSocket（SSE 保留至 H5 归档）

#### Task 4.1: 后端挂 ws + 双写（M）

**描述：** Koa 挂 ws 库（同一 HTTP server upgrade）；`lineup.action.js:387` 的 notify 处**双写 SSE + WS**；事件语义保持 `connected` / `lineup_published`；token 沿 query 鉴权。SSE 通道不动。

**验收标准：**
- [ ] WS 连接鉴权（无 token / 假 token 拒绝）
- [ ] 发布阵容后 SSE 与 WS 双通道都收到 `lineup_published`
- [ ] 后端既有测试全绿（SSE 回归无破坏）

**验证：**
- [ ] `npm test`
- [ ] 手动：wscat（或小程序临时连）验证双通道

**依赖：** 无（可与 Phase 3 并行）
**涉及文件：** `package.json`（ADD ws 依赖）、服务入口 `app.js`（MODIFY）、`src/action/lineup.action.js`（MODIFY）+ 测试
**规模：** M

#### Task 4.2: 前端 useWS（M）

**描述：** `composables/useSSE.ts` → `useWS.ts`（R4 该文件的 storage 引用一并处理）：保留重连退避，补小程序 onHide 断连 / onShow 重连；轮询降级开关。接入比赛列表/详情等消费通知的页面并处理刷新。

**验收标准：**
- [ ] 双设备：A（H5 或开发者工具）发布阵容，B（真机小程序）实时收到并刷新
- [ ] 断网 → 重连成功；降级开关打开时走轮询且功能可用
- [ ] H5 的 SSE 通知不受影响（回归）

**验证：**
- [ ] `cd client-mp && npm run test`
- [ ] 手动：双设备 + 断网重连两条真机路径

**依赖：** Task 4.1、Task 3.2（消费页存在）
**涉及文件：** `client-mp/src/composables/useWS.ts`（ADD，替代 useSSE）+ 消费页面接线
**规模：** M

### ✅ Checkpoint: 实时通知
- [ ] 双设备真机通知验证通过；H5 SSE 回归无破坏

---

### Phase 5: 战术板 canvas 重写（最大工作量块，spike 先行）

#### Task 5.1: canvas spike（S）——可提前并行

**描述：** 临时页面（不进主流程）：canvas 2d 绘制球场 + 单节点拖拽真机手感验证。产出结论：坐标换算方案（rpx/canvas 尺寸/缩放）、命中检测精度、帧率。

**验收标准：**
- [ ] 真机拖拽跟手（无明显掉帧/偏移），结论写入本 plan 附注或 DEVLOG

**验证：** 真机手测 + spike 结论记录
**依赖：** Task 0.1（可与 Phase 1–4 任意阶段并行，建议尽早）
**涉及文件：** `client-mp/src/pagesTactical/spike.vue`（ADD，完成后删）
**规模：** S

#### Task 5.2: 只读渲染组件 canvas 化（M）——前置 OQ-3 已拍板

**描述：** canvas 版 `FootballPitch` + `PlayerCircle` 只读模式（对齐 `:interactive="false"` 语义，含球员 flip_pos_x 翻转等现状特性），接入 LineupViewPage（归属按 OQ-3）。`FormationSelector`/`PlayerListDrawer` 若只读页未用到则留到 5.3。

**验收标准：**
- [ ] 只读阵容页渲染与 H5 视觉对齐（球场/节点/翻转/名称）
- [ ] 保存的数据结构不变（复用现有 action，无后端改动）

**验证：**
- [ ] `cd client-mp && npm run test`
- [ ] 手动：真机对比 H5 阵容查看页

**依赖：** Task 5.1、Task 3.5、OQ-3
**涉及文件：** `client-mp/src/components/tactical/`（canvas 版）+ `pages/lineup/view.vue` 接线
**规模：** M

#### Task 5.3: 编辑交互层（M）

**描述：** canvas 组件编辑模式：touch 事件替代 pointer，命中检测（点到圆心距离）、单指拖拽（对齐现状，多指不做）；`FormationSelector` / `PlayerListDrawer` 平移替换；`useTacticalBoard` 纯逻辑复用（其测试 Node 直跑）。

**验收标准：**
- [ ] 拖拽/选中/换人/换阵型交互对齐 H5 现状单指能力
- [ ] `useTacticalBoard` 测试不改动或仅改 import 即通过

**验证：**
- [ ] `cd client-mp && npm run test -- -t "TacticalBoard"`
- [ ] 真机手测编辑手势

**依赖：** Task 5.2
**涉及文件：** `client-mp/src/components/tactical/`（MODIFY）+ `lineup/hooks/useTacticalBoard.ts` 平移
**规模：** M

#### Task 5.4: 战术板页整合与保存发布链路（M）

**描述：** `TacticalBoardPage` → 分包 `pagesTactical/lineup/board` 整合；保存/发布链路复用现有 action；放开 3.3 比赛详情页的入口占位。

**验收标准：**
- [ ] 全链路真机可用：编辑 → 保存 → 发布 → 对端收到 `lineup_published` 并刷新
- [ ] 分包加载正常（入口跳转、体积）

**验证：**
- [ ] `cd client-mp && npm run test`、`npx vue-tsc --noEmit`
- [ ] 手动：真机全链路 + 双设备通知

**依赖：** Task 5.3、4.2、3.3
**涉及文件：** `pagesTactical/lineup/board.vue`（ADD）、`pages/match/detail.vue`（MODIFY 放开入口）
**规模：** M

### ✅ Checkpoint: 战术板（人工复核点）
- [ ] 拖拽、选中、保存阵容、发布通知全链路真机可用（对齐原阶段 5 验收）
- [ ] 主包体积复检（战术组件若在主包，此时为最终体积状态）

---

### Phase 6: 联调与上线

#### Task 6.1: 上线清单执行（S）

**描述：** 按关联 checklist 执行：API 合法域名配置（含 WS 域名 wss）、主包 < 2MB 终检、体验版 → 提审 → 发布。提审前确认类目（OQ-5）。过审后 H5 归档（归档后才允许下线 SSE，A3）。

**验收标准：**
- [ ] 小程序过审上线，对齐 Overview 成功标准
- [ ] H5 归档动作与 SSE 下线条件记录在 checklist

**验证：** 逐项对照 `docs/miniprogram_launch_checklist.md` 打勾
**依赖：** 全部前序 Checkpoint 通过
**涉及文件：** `docs/miniprogram_launch_checklist.md`（MODIFY 勾选）、`client-mp/src/manifest.json`（正式 appid）
**规模：** S

### ✅ Checkpoint: Complete
- [ ] 全部验收标准达成；小程序可日常使用（看赛程 / 排阵容 / 战术板）
- [ ] 人工复核通过，准备归档 H5

---

## 并行化说明

- **安全并行**：Task 2.1/2.2（纯后端）与 Phase 0/1 并行；Phase 3 各页任务相互独立（`pages.json` 在 1.3 定型后）可多会话分摊；Task 5.1 spike 随时插入；图标映射表、文档属低风险并行项。
- **必须串行**：所有 DB migration（2.1）；`pages.json` 结构（0.1→1.3）；战术组件链（5.1→5.2→5.3→5.4）。
- **需协调**：共享 `utils/nav.ts`、守卫、请求封装的页面任务以 1.2/1.3 的契约为准，契约先行后并行。
- 与 checklist 的备案流程（1~3 周）全程并行推进。

## Risks and Mitigations

| 风险 | 影响 | 缓解 |
|---|---|---|
| 老账号绑定方案未拍板即开发（OQ-2） | 高 | Task 2.2 前必须拍板；推荐「密码绑定为主 + 管理端手填 openid 为辅」 |
| canvas 手感不达预期 | 高 | Task 5.1 spike 先行验证真机手感，再铺开 5.2–5.4 |
| 类目资质被拒（个人主体） | 高 | 选「工具」类目最稳；Task 6.1 提审前确认 |
| 主包超 2MB | 中 | Phase 3 Checkpoint 预检；OQ-3 归属拍板缓解；分包兜底 |
| px→rpx 换算错位 | 中 | Task 3.0 脚本 + dry-run 抽查；UniformStatsPage 单独路径 |
| wot-design-uni 版本兼容 | 中 | 锁定版本；升级须全量 vitest + 真机回归 |
| 68 处 van-icon 名称映射 | 低 | 脚本辅助生成映射表，随 Phase 3 各页消化 |
| 手机号能力不可用 | 已关闭 | 事实保留：个人主体不可获取手机号；`phone` 非唯一键且可空（`db/init.sql:17`），现有流程不依赖其唯一性，无需重设计 |

## Open Questions（拍板项 —— 均绑定截止任务）

| # | 问题 | 建议默认值 | 截止 |
|---|---|---|---|
| OQ-1 | tabBar 结构 | 首页 / 比赛 / 数据 / 我的（与 H5 一致），阵容从比赛详情进 | Task 0.1 前 |
| OQ-2 | 老账号绑定方式 | 老账号密码绑定为主 + 管理端手填 openid 为辅；phone 不作匹配键 | Task 2.2 前 |
| OQ-3 | 战术组件归属（主包组件 / 查看页进分包 / 两套渲染） | 「阵容查看页与战术组件一并进分包」——主包瘦身且免两套渲染；代价是入口跳转路径变化 | Task 0.1 前（pages.json）；Task 5.2 落地 |
| OQ-4 | RegisterPage 去留 | 并入 LoginPage 补资料流程 | Task 2.3 内 |
| OQ-5 | 提审类目 | 个人主体「工具」类目 | Task 6.1 前 |

## 明确不做（再次声明）

H5 双端共存、微信支付、对象存储、UGC/社区类功能（企业资质项）、多指手势（pinch 缩放等新增交互，v1 对齐现状单指拖拽）。对象存储在未来图片规模显著变大时作为独立增量引入，与本迁移解耦。

## 执行前核对（来自 planning-and-task-breakdown 验证清单）

- [x] 每个任务有验收标准
- [x] 每个任务有验证步骤（可执行命令或明确手测路径）
- [x] 任务依赖已识别并按依赖排序（A6：登录闭环提前）
- [x] 无任务触碰超过 ~5 个核心文件（1.4 为机械批量替换，已注明拆分策略）
- [x] 各阶段间有 Checkpoint，两处标注人工复核（登录闭环、战术板）
- [x] **人工过目本 plan 后开始执行**（2026-08-30 用户指示「执行该plan」）

## 执行状态（2026-08-30）

- ✅ Task 0.1–5.4 代码全部完成并通过自动化验证（client-mp vitest 39/39、vue-tsc 0 错、build:mp-weixin 通过、主包 176K/总包 996K；后端新增 wx-login 12 用例 + ws 8 用例全绿、migration 本地执行且幂等）。Open Questions 均按建议默认值落地（OQ-1/2/3/4；OQ-5 待提审前确认）。
- ⬜ 待人工验证（开发者工具/真机）：登录三路径、头像上传、双设备 lineup_published 通知、断网重连、spike 拖拽手感（验证后删 spike 页）、正式 appid 与合法域名配置、提审（Task 6.1，见 checklist 人工待办）。
- 实施偏离记录：①hooks 函数式 API 用 uni.showToast/showModal 而非 wot useToast（需组件实例）；②FootballPitch+PlayerCircle 合并为单组件 PitchBoard（canvas 版，props/emits 契约保持）。详见 DEVLOG。
