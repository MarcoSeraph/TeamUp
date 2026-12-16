# DEVLOG

## 2026-10-02

### 登录页「切换其他账号」修复 — 空 bind_ticket 导致的「登录会话已失效」+ 微信换绑（openid 迁移）

现象：在 pending（等待审核）页点「切换其他账号」进入登录页绑定表单，点「立即绑定并登录」只会收到「登录会话已失效，请重试」，请求根本没发出去。

根因是登录页的 `submitBind` / `submitCreate` 有一道纯前端守门：`bindTicket` 为空直接 return。而 `bindTicket` 只由 `POST /auth/wx-login`（status=unbound）写入，`logoutToUnbound()` 却把它清空、同时把 `booted = true` 以阻止自动静默登录（否则 openid 已绑定，会立刻把用户登回旧账号）——于是「切换其他账号」必然停在一个 ticket 为空的表单上。设计上真正缺的是「已绑定的微信如何换号」这条路径：`wx-login` 只会登回旧账号，`wx-bind` 又用 409 拒绝已占用的 openid。

本次按「后端支持换绑」方案落地：登录页带 `switch_account: true` 重新静默登录，服务端在 openid 已绑定时也下发票据（但不下发会话）；`wx-bind` 在账号密码校验通过后，把 openid 从旧账号迁到目标账号（旧账号 openid 置 NULL），迁移的两步写在事务内完成。

**涉及文件:**
- `src/action/auth.action.js` (MODIFY)：`/wx-login` 新增 `switch_account === true` 分支（不查库、不发会话，只签发携带当前 openid 的 bind_ticket）；`/wx-bind` 重排校验顺序为「查账号 → 验密码 → 查归属 → 迁移」，新增 openid 迁移（`pool.getConnection` + beginTransaction + 两次 UPDATE + commit/rollback/release）；密码错误由 401 改为 400
- `src/action/__tests__/wx-login.test.js` (MODIFY)：新增 wx-login 切号 2 例（含 `switch_account: 'true'` 字符串不生效的守卫）、wx-bind 换号事务 1 例、换号中途失败回滚 1 例；更新密码错误 401→400、绑定查询顺序、404 查询次数等既有断言
- `client-mp/src/stores/user.ts` (MODIFY)：`wxLogin(code, options?)` 追加 `switchAccount`，请求体固定带 `switch_account`
- `client-mp/src/pages/login/index.vue` (MODIFY)：新增 `switchIntent` 状态；`silentLogin` 透传切号意图；`logoutToUnbound` 改为「清 ticket → 置切号意图 → 重新静默登录 → 直接进绑定子视图」；重试按钮改走 `retrySilentLogin()`（原 `@click="silentLogin"` 会把点击事件当参数传入）；切号成功后提示「账号已切换」
- `client-mp/src/stores/__tests__/user.test.ts` (MODIFY)：新增切号意图 payload 用例 + 普通静默登录必须显式带 `switch_account: false` 的断言
- `DEVLOG.md` (MODIFY)：本条

**变更内容:**
- 密码错误改 400 是本次的另一半根因修复：`/auth/wx-bind` 原来对「用户名或密码错误」也回 401，而小程序请求层把任何 401 一律当成会话过期（清 storage + emit + reLaunch 登录页 + toast「登录已过期，请重新登录」），用户只是输错密码却被踢回登录页并丢掉整个流程
- 换号写库刻意用事务：先 `openid = NULL` 释放 `uk_openid`，再挂到目标账号，中途失败必须回滚，否则旧账号会凭空丢掉微信绑定（对比 `/wx-create` 改名那条「刻意不用事务」的判断：那里失败只是名字难看，这里失败是身份绑定丢失）
- 迁移只在「密码校验通过」之后发生，防止用错误密码触发写入；目标账号已绑别的微信仍是 409，不允许抢绑
- 已知取舍（记录未处理）：换号会让旧账号失去微信绑定或自动登录，旧账号密码仍可用（H5）登录；微信注册的账号密码是随机值，其持有者实际上依赖换号者主动告知。另外切号后走「新队员入队」仍会 409（一个微信只允许一个账号），这是产品规则不是缺陷
- 本地 `.env` 指向 `DB_HOST=localhost / DB_NAME=teamup`，属于本机开发库；本次改动无需任何 DDL 或数据迁移（`openid` 列与 `uk_openid` 唯一键此前已由 `db/migrate_wx_login.sql` 建好），迁移动作只发生在运行时由用户操作触发

**验证:**
- 后端 `npx vitest run`：8 文件 67 例全绿（wx-login 21 例）
- 小程序 `cd client-mp && npx vitest run`：59 例全绿；`vue-tsc --noEmit` 0 错
- 真机/开发者工具待人工验证：pending → 切换其他账号 → 输入另一个账号密码 → 应提示「账号已切换」并进入新账号；旧账号 openid 应变为 NULL

## 2026-10-01

### 微信用户名优化 — 入队可自定 / 留空生成短号 / 后续可改 + 存量迁移

微信新用户走「新队员快捷入队」建号时，`username` 被写成 `wx_<openid>` 占位串（openid 约 28 位，拼接后约 31 字符），该值在「我的」页头像下方以 `@用户名` 直接展示，也出现在球员管理、队服统计等列表的 `@用户名` 上。本次把它改为「入队页选填、留空自动生成 `player_000123` 短号、后续可在「我的」页自助修改」，并一次性清理存量数据。

根因是 `wx-create` 为了满足 `username NOT NULL UNIQUE` 走了最省事的占位路径，而非微信平台限制（微信只限制自动获取昵称/头像/微信号，不限制让用户手填）。`openid` 一直独立存在 `openid` 列，本次不动绑定关系。

**涉及文件:**
- `src/util/username.js` (ADD)：用户名规则的唯一权威实现。`validateUsername(raw, { current })` 做类型守卫 + 长度 + 保留前缀校验；`buildGeneratedUsername(id)` 出 `player_+补零 6 位 id`；`buildTempUsername(openid)` 出定长 20 字符的建号占位名；`buildFallbackUsername(id)` 出冲突降级名
- `src/action/auth.action.js` (MODIFY)：`/wx-create` 接收可选 `username`（合法直接用 / 非法 400 / 占用 409 / 未提供自动生成）；落库改为「先写 `tmp_<sha256前16位>` 占位 → 按 insertId 改名为短号」，**刻意不用事务**（INSERT 成功即产出合法 pending 账号，把外观性改名包进事务会把「名字丑」升级成「注册失败」）；`ER_DUP_ENTRY` 按撞的键区分 `uk_openid` / `uk_username` 回对应 409。`/update-profile` 接收可选 `username`，空串/null 视为不修改，「提交值 === 当前值」直接跳过校验并 no-op
- `src/util/__tests__/username.test.js` (ADD)、`src/action/__tests__/wx-login.test.js` (MODIFY)、`src/action/__tests__/auth.action.test.js` (MODIFY)：工具 14 例 + wx-create 8 例 + update-profile 6 例
- `client-mp/src/utils/username.ts` (ADD) + `__tests__/username.test.ts` (ADD)：与后端同规则的镜像实现，仅用于表单即时反馈，服务端仍是唯一权威（两侧不共享模块，仓库无 shared 目录）
- `client-mp/src/stores/user.ts` (MODIFY)：`wxCreate` 追加第 5 个可选位置参数 `username`，透传请求体
- `client-mp/src/stores/__tests__/user.test.ts` (MODIFY)：补 payload 断言，锁住 `branchId` / `username` 的位置参数顺序
- `client-mp/src/pages/login/index.vue` (MODIFY)：入队表单「球员昵称」下方新增「用户名（选填）」，`submitCreate` 非空时先本地校验
- `client-mp/src/pages/profile/index.vue` (MODIFY)：编辑资料弹窗新增「用户名」，仅在与当前值不同时提交；变更后为空则提示「用户名不能为空」（服务端对空串是按「不修改」处理的，静默无效果）
- `tmp_migrate_wx_usernames.js` (ADD)：存量占位用户名一次性迁移。精确谓词 `username = CONCAT('wx_', openid)`，默认 dry-run，`--apply` 才落库，逐行 try/catch + 目标名冲突降级
- `DEVLOG.md` (MODIFY)：本条

**变更内容:**
- 用户名规则刻意宽松：长度 2–20 个 Unicode 字符（按码点计），只禁空白与 `@`，**不做字符集白名单** —— 球队真实数据里存在 `Frank（林赞）`（全角括号）与 `陈科荣`，严格白名单会让这些账号无法保存任何资料
- 保留前缀 `wx_` / `player_` 只约束用户手动输入；系统生成的 `player_xxxxxx` 不经校验，配合 `update-profile` 的「同值跳过校验」守卫，保证自动生成的用户保存昵称不会被自己的用户名挡住
- 临时占位名弃用 `wx_<openid>`：`openid` 是 VARCHAR(64) 而 `username` 是 VARCHAR(50)，mock 模式下 openid 长度不受控，会 `ER_DATA_TOO_LONG` 或被静默截断后撞唯一键
- 迁移识别谓词弃用 `LIKE 'wx\_%'`：会误伤用户自选的 `wx_` 开头名字，collation `utf8mb4_unicode_ci` 还会额外命中 `WX_xxx`，且 `\_` 转义行为依赖 `sql_mode`
- 迁移脚本刻意不注册进 `src/db/migrate.js`：那里注册的先例（branch/match 回填）是「补齐 NULL」的幂等回填，失败无损害；本次改写用户可见身份，不应在服务启动时静默执行
- 不重命名既有「用户名」标签、不动 `client/`（H5）：微信用户密码为随机值无法登录 H5，数据修好后 H5 展示自然恢复正常，改标签反而制造两端称谓分叉
- 已知副作用（记录未处理）：`username` 是 lineup/match/home/finance 的昵称兜底值、是 uniform 搜索列，改名后昵称为空的用户兜底展示由长串变短号（改善），按旧名搜索不再命中（预期）；`wsServer` 的 `connected` 事件载荷取自 token 内的 username，未重登的客户端在 token 过期前仍持旧值

**验证:**
- 后端 `npm test`：auth/username 相关用例全绿
- 小程序 `cd client-mp && npm test`（55 例）+ `npm run type-check` 全绿
- 迁移 dry-run 已执行：本地库命中 1 行 `#33 wx_odGRN3a_KJH7jZLNgMqg19r4mLxY -> player_000033`，确认后加 `--apply` 落库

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
