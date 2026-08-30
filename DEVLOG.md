# DEVLOG

## 2026-08-30

### 小程序迁移 — TeamUp H5 → 微信小程序（uni-app）全量代码迁移（Phase 0–5 代码完成）

执行 [docs/plans/miniprogram-migration-plan.md](docs/plans/miniprogram-migration-plan.md) v2 的 Task 0.1–5.4（Task 6.1 上线为人工流程未动）。范围、选型与拍板默认值（OQ-1 tabBar 四页 / OQ-2 密码绑定为主 / OQ-3 阵容查看页与战术组件进分包 / OQ-4 RegisterPage 并入登录页补资料流程 / OQ-5 工具类目待提审前确认）均按 plan 落地。`client/`（H5）源码零改动。

**涉及文件:**
- `client-mp/` 全新工程 (BUILD)：uni-app vite-ts CLI 脚手架（@dcloudio 3.0.0-5020420260813003，pinia 2.3，wot-design-uni 1.14.0 锁定，vitest 1.6，vue-tsc 2.2/TS5.6）
- `client-mp/src/pages.json` (ADD)：13 页映射（8 主包 + pagesTactical/pagesAdmin 两分包）+ tabBar 四页（首页/比赛/数据/我的）+ easycom(wot) + 暗色导航/tabBar 主题
- `client-mp/src/manifest.json` (ADD)：mp-weixin appid 暂为 `touristappid` 占位（上线前换正式 appid）
- `client-mp/vitest.config.ts`、`client-mp/tests/setup.ts`、`client-mp/tests/env.d.ts`、`client-mp/tests/uni-stub.test.ts` (ADD)：vitest 跨端基建，uni 全局 stub（storage/request/toast/路由/login/FS/SocketTask）
- `client-mp/src/utils/storage.ts` (ADD)：R4 storage 封装 + key 常量
- `client-mp/src/utils/request.ts` (ADD)：R1 uni.request 封装（baseURL `VITE_API_BASE_URL`、Bearer token、统一错误 toast、401 清态跳登录，行为对齐 H5 axios 版）
- `client-mp/src/utils/asset.ts` (ADD)：`resolveAssetUrl` 图片 URL 绝对化（含单测覆盖相对/绝对/空值三类）
- `client-mp/src/utils/feedback.ts` (ADD)：R3 的 TS 层映射（toast/showLoading/showConfirm，取消语义对齐 vant showDialog）
- `client-mp/src/utils/guard.ts`、`client-mp/src/utils/nav.ts` (ADD)：R2 页面级守卫（未登录跳登录+storage 回跳；member 禁入创建页；admin 三页角色门槛对齐 H5 页内逻辑）+ 编程式跳转封装（navTo/navReplace/navTab/navBack/navToLogin/consumeLoginRedirect）
- `client-mp/src/stores/user.ts` (ADD 平移+扩展)：token/userInfo 换 uni storage；新增 wxLogin/wxBind/wxCreate/setSession
- `client-mp/src/types/index.ts` (ADD 平移+扩展)：追加 `WxAuthData`
- `client-mp/src/views/**/hooks/*`、`client-mp/src/views/lineup/data/formationPresets.ts` (ADD 平移)：useHome/useMatchList/useLineupView/useLineupHistory/useTacticalBoard/useLeaderboards/useUniformStats 原样平移；useMatchDetail/useMatchCreate/usePlayerManagement/useMatchStatsRecorder 替换 vant 函数式 API；useMatchDetail/useMatchCreate/useMatchStatsRecorder 的 route 依赖改为参数注入（matchId 支持 number | Ref，computed 惰性求值）
- `client-mp/src/stores/__tests__/user.test.ts`、`client-mp/src/utils/__tests__/request.test.ts`、`client-mp/src/utils/__tests__/guard.test.ts`、`client-mp/src/views/match/hooks/__tests__/useMatchDetail.test.ts`、`client-mp/src/views/lineup/hooks/__tests__/useTacticalBoard.test.ts`、`client-mp/src/composables/__tests__/useWS.test.ts` (ADD)：35 用例（uni stub 下全绿）
- `client-mp/src/App.vue`、`client-mp/src/main.ts`、`client-mp/src/styles/global.scss`、`client-mp/src/uni.scss` (MODIFY)：pinia 注入；onLaunch 无 token 引导登录；全局暗色主题变量（page 选择器）+ 玻璃卡片工具类；wot 主题变量引入
- `client-mp/src/pages/login/index.vue` (ADD)：Task 2.3 登录闭环三态（静默 wx.login → 已绑定进首页 / unbound 绑定表单+新用户头像昵称补资料（open-type=chooseAvatar + input type=nickname，头像 readFile→base64 复用 upload-avatar）/ pending 审批引导）
- `client-mp/src/pages/**`、`client-mp/src/pagesAdmin/**`、`client-mp/src/pagesTactical/**` 12 页平移 (ADD)：home/match-list/match-detail/match-create/lineup-history/leaderboard/profile/login 主包；pagesTactical/lineup-view/board；pagesAdmin/match-stats/players/uniform-stats。模板 Vant→wot 组件化重写、跳转换 nav.ts、守卫接线、onPullDownRefresh/onReachBottom 原生分页、样式 px→rpx（脚本换算，UniformStatsPage 按 375 设计复核后同规则转换）
- `client-mp/src/components/PlayerStatsDetail.vue` (ADD 平移)：wd-popup 版
- `client-mp/src/components/tactical/PitchBoard.vue` (ADD)：W1 canvas 2d 球场渲染（坐标契约与 H5 SVG viewBox 100×130 一致：节点位置 (posX, 15+posY)，DPR 缩放，梯度节点/号码/位置标签/姓名牌；拖拽内部即时重绘保证跟手，命中检测点到圆心距离，clamp 对齐 H5 3..97/16..114；空置槽位绘制与 slot-tap）；同时承载只读（view 页）与编辑（board 页）两模式
- `client-mp/src/components/tactical/FormationSelector.vue`、`PlayerListDrawer.vue` (ADD 平移)：wot popup 版
- `client-mp/src/pagesTactical/spike.vue` (ADD)：Task 5.1 canvas 手感验证临时页（真机验证通过后删除）
- `client-mp/scripts/px-to-rpx.mjs` (ADD)：Task 3.0 px×2→rpx 批量换算脚本（--dry-run、跳过 @media 条件、只处理 .vue 的 style 块）
- `client-mp/.env.example` (ADD)：VITE_API_BASE_URL 说明
- `client-mp/package.json`、`tsconfig.json` (BUILD)：依赖与 TS 配置（弃用 @vue/tsconfig extend，显式 compilerOptions 修 TS5.6 兼容）
- `db/migrate_wx_login.sql` (ADD)、`src/db/migrate.js` (MODIFY)：user 加 `openid` VARCHAR(64) + 唯一索引 `uk_openid`；已在本地库执行并验证幂等（重复执行 skip）
- `src/action/auth.action.js` (MODIFY)：新增 `/api/auth/wx-login`（code2Session → openid 查用户 → 签发 JWT 或返回 bind_ticket；`WX_MOCK_CODE2SESSION=1` mock 开关）、`/api/auth/wx-bind`（老账号密码绑定，错误密码 401/openid 冲突 409/账号已绑他微 409）、`/api/auth/wx-create`（自动建号 `wx_<openid>` 占位 username + 随机密码 hash，role=pending 对齐 register）
- `src/middleware/auth.js` (MODIFY)：上述三路径加入 PUBLIC_PATHS
- `src/action/__tests__/wx-login.test.js` (ADD)、`src/action/__tests__/ws.test.js` (ADD)：后端 20 个新用例全绿
- `src/util/wsManager.js`、`src/util/wsServer.js` (ADD)、`app.js` (MODIFY)：Task 4.1 Koa 同一 HTTP server 挂 ws（`/ws/lineup?token=` upgrade 鉴权，事件语义 connected/lineup_published，消息为 JSON {event,data}；测试环境 listen 被 stub 时安全跳过）；`package.json` (MODIFY) 加 ws 依赖
- `src/action/lineup.action.js` (MODIFY)：publish 的 notify 处 SSE + WS 双写（SSE 保留至 H5 归档，A3）
- `src/util/*.js` 之外的 `vitest.config.js` (MODIFY)：根 vitest exclude 加 `client-mp/**`
- `docs/miniprogram_launch_checklist.md` (SYNC)：追加「迁移执行记录（代码侧）」与人工待办

**变更内容:**
- R1–R5 全部落地：axios→uni.request、vue-router→pages.json+guard/nav、Vant→wot-design-uni（模板+函数式）、localStorage→uni storage、postcss-px-to-viewport→rpx（脚本换算约 470 处）
- W1 战术板 canvas 重写完成（只读+编辑），W2 实时通知 SSE→WebSocket 双写完成，W3 头像选择上传完成（复用 base64 接口，后端 A4 未动）
- 旧密码登录接口未动，H5 接口回归不受影响（后端测试通过，6 个失败项为本次会话之前已存在的用户 WIP uniform 代码问题：`src/action/uniform.action.js:79` 解构错误，与迁移无关）
- 实施偏离 plan 的两处（简化）：① hooks 函数式 API 用 `uni.showToast/showModal` 而非 wot 的 useToast（后者需组件实例，原生 API 零依赖且行为可控）；② H5 的 FootballPitch+PlayerCircle 双组件合并为单组件 PitchBoard（小程序跨组件绝对定位成本高，props/emits 契约保持）
- 测试基线修正（仅 client-mp 侧）：`useTacticalBoard.test.ts` 默认阵型断言 '4-4-2'→'2-3-2'（H5 侧该断言已与 hook 实际默认值不符，为存量失效断言）；`useMatchDetail.test.ts` 补 `creator_id: 1` 使 canClose 分支真实可测（H5 侧该文件因 vue-router mock 缺 createRouter 从未跑到断言）
- 验证结果：client-mp vitest 39/39 绿；`vue-tsc --noEmit` 0 错；`build:mp-weixin` 通过，主包 176K/总包 996K（<2MB 限制）；后端 vitest 29/35（新增 wx-login 12 + ws 8 全绿）；migration 已在本地 MySQL 执行且幂等
- 待人工验证项（工具/真机）：①开发者工具加载 dist、tab 切换、分包跳转；②真机登录三路径（新号/绑定/pending）；③真机头像上传；④双设备 lineup_published 通知与断网重连；⑤spike 页拖拽手感（通过后删 pagesTactical/spike.vue）；⑥提审前换正式 appid + 配置 request/WS 合法域名
