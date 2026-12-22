# TeamUp 小程序浅色活力主题改版需求规格书 (Spec)

- **文档日期**：2026-12-19
- **适用端**：仅小程序端（`client-mp/`），不包含 Web/H5 端（`client/`）
- **视觉定位**：浅色活力风（参考 FotMob / 懂球帝 / Keep）—— **活力绿茵 + 阳光橙**
- **状态**：待审阅

---

## 1. 背景与目标

### 1.1 现状问题
当前 `client-mp` 沿用了早期偏暗紫蓝的深色模板（`#1A1A2E` / `#16213E` + 半透明毛玻璃 + `#10B981`），存在以下体验痛点：
1. **视觉暗沉压抑**：暗紫蓝底色叠加半透明毛玻璃，整体观感偏闷、像蒙了一层灰雾，缺乏业余足球俱乐部的青春感与运动活力。
2. **户外可读性差**：球员常在白天户外球场或通勤途中查看比赛报名、排兵布阵，低对比深色界面在强光下反光严重、信息辨识费力。
3. **色值分散难以维护**：除 `client-mp/src/styles/global.scss` 中的 CSS 变量外，各页面与组件中存在约 **273 处硬编码 hex/rgba 色值**（含大量仅适配深色底的 `rgba(255, 255, 255, 0.08)` 等），直接改变量会导致局部看不清或断层。

### 1.2 改版目标
1. **整体切换为浅色活力主题**：以干净轻盈的浅冷灰画布（`#F4F6F9`）+ 纯白卡片（`#FFFFFF`）为基底，配合**活力绿茵（`#16A34A`）主色**与**阳光橙（`#F97316`）情绪点缀色**。
2. **建立清晰的视觉层次**：「活力绿茵头图 + 纯白清爽内页」——首页与个人中心顶部采用鲜亮绿茵渐变配白字拉满足球氛围；其余区域及所有二级页面、战术板外壳、管理端页面统一采用纯白/浅灰清爽风格。
3. **建立单一事实来源（Design Tokens）**：收敛 `client-mp/src` 内所有硬编码界面色值至语义化 CSS 变量，并同步配置 `wot-design-uni` 主题变量与 `pages.json` 原生导航/TabBar 配色，使后续微调主题只需改动全局样式文件。

### 1.3 非目标（Out of Scope）
- 不同步修改 Web/H5 端（`client/`）。
- 不实现“浅色/深色双主题切换”功能（专注打磨单一高质量浅色主题）。
- 不调整业务交互流程、接口协议、页面路由结构或新增业务功能。
- 不为 TabBar 新增自定义图标（保持现有文字 TabBar，仅更新配色与边框）。

---

## 2. 视觉系统与 Design Tokens 规范

### 2.1 核心色板定义（`client-mp/src/styles/global.scss`）

> 遵循 60% 浅灰/纯白画布 + 30% 深炭文字与卡片结构 + 10% 绿茵/阳光橙活力点缀的配色比例。

| 分类 | CSS 变量名 | 推荐色值 | 用途说明 |
| :--- | :--- | :--- | :--- |
| **画布与表面** | `--color-bg` | `#F4F6F9` | 页面主背景（极轻冷灰，衬托纯白卡片） |
| | `--color-bg-card` | `#FFFFFF` | 核心内容卡片背景 |
| | `--color-bg-elevated` | `#F8FAFC` | 卡片内嵌区块、次级面板背景 |
| | `--color-bg-input` | `#F1F5F9` | 输入框默认背景（聚焦态切 `#FFFFFF` + 主色边框） |
| | `--color-bg-subtle` | `#EEF2F6` | 轻标签、中性胶囊、次级按钮底色 |
| | `--color-bg-mask` | `rgba(15, 23, 42, 0.45)` | 弹窗与抽屉遮罩层 |
| **品牌与活力色** | `--color-primary` | `#16A34A` | 品牌主色（活力绿茵）：主按钮、选中态、主强调 |
| | `--color-primary-light` | `#22C55E` | 主色亮阶：渐变起色、高亮图标 |
| | `--color-primary-dark` | `#15803D` | 主色深阶：按钮按压态、渐变深阶 |
| | `--color-primary-soft` | `rgba(22, 163, 74, 0.10)` | 主色浅底：报名中标签、选中胶囊底色 |
| | `--color-accent` | `#F97316` | 活力辅助色（阳光橙）：候补/热门/荣誉/关键数据点缀 |
| | `--color-accent-light` | `#FB923C` | 辅助色亮阶：橙色渐变起色 |
| | `--color-accent-soft` | `rgba(249, 115, 22, 0.12)` | 辅助色浅底：满员/候补/MVP 徽章底色 |
| **文字层级** | `--color-text` | `#0F172A` | 主标题与正文（深炭黑，强光对比度 > 15:1） |
| | `--color-text-secondary` | `#475569` | 副标题、时间地点、辅助说明 |
| | `--color-text-muted` | `#94A3B8` | 占位符、禁用态、弱提示信息 |
| | `--color-text-inverse` | `#FFFFFF` | 绿茵头图与实心彩色按钮上的纯白主文字 |
| | `--color-text-inverse-secondary` | `rgba(255, 255, 255, 0.85)` | 绿茵头图上的半透明辅助文字 |
| **语义状态色** | `--color-success` | `#16A34A` | 成功、报名中、已通过 |
| | `--color-success-soft` | `rgba(22, 163, 74, 0.10)` | 成功态标签浅底 |
| | `--color-warning` | `#F59E0B` | 警告、满员候补、待审核 |
| | `--color-warning-soft` | `rgba(245, 158, 11, 0.12)` | 警告态标签浅底 |
| | `--color-danger` | `#EF4444` | 错误、取消比赛、退出、移除球员 |
| | `--color-danger-soft` | `rgba(239, 68, 68, 0.10)` | 危险态标签浅底 |
| | `--color-info` | `#0EA5E9` | 常规信息提示、友谊赛/分组标识 |
| | `--color-info-soft` | `rgba(14, 165, 233, 0.10)` | 信息态标签浅底 |
| **边框与分割** | `--color-border` | `#E2E8F0` | 卡片描边、表单默认边框 |
| | `--color-divider` | `#F1F5F9` | 列表项分割线 |
| **阴影与渐变** | `--shadow-card` | `0 4rpx 20rpx rgba(15, 23, 42, 0.05)` | 轻盈柔和卡片阴影 |
| | `--shadow-elevated` | `0 12rpx 32rpx rgba(15, 23, 42, 0.10)` | 浮层/重要卡片阴影 |
| | `--shadow-primary` | `0 8rpx 24rpx rgba(22, 163, 74, 0.24)` | 绿茵主按钮轻发光阴影 |
| | `--gradient-hero` | `linear-gradient(135deg, #22C55E 0%, #16A34A 58%, #0D9488 100%)` | 首页与个人中心活力绿茵头图渐变 |
| | `--gradient-primary` | `linear-gradient(135deg, #22C55E 0%, #16A34A 100%)` | 主 CTA 按钮渐变 |
| | `--gradient-accent` | `linear-gradient(135deg, #FB923C 0%, #F97316 100%)` | 阳光橙强调按钮/徽章渐变 |

### 2.2 卡片与表面质感规范
- **废除暗色毛玻璃**：原 `.glass-card`（`rgba(22, 33, 62, 0.6)` + `backdrop-filter: blur(20px)`）改为清爽实心纯白卡片风格：
  - `background: var(--color-bg-card)`（`#FFFFFF`）
  - `border: 1rpx solid var(--color-border)`
  - `box-shadow: var(--shadow-card)`
  - `border-radius: var(--radius-lg)`
- **头图内悬浮胶囊（例外）**：仅在绿茵渐变头图（`.home-header`、个人中心头图）内部的分舵切换器、角色徽章等元素，可使用浅透明白玻璃效果（`rgba(255, 255, 255, 0.18)` + `border: 1rpx solid rgba(255, 255, 255, 0.28)` + 纯白文字）。

---

## 3. 全局框架与页面分层视觉规范

### 3.1 小程序原生配置（`client-mp/src/pages.json`）
- **`globalStyle`**：
  - `navigationBarBackgroundColor`: `"#FFFFFF"`
  - `navigationBarTextStyle`: `"black"`
  - `backgroundColor`: `"#F4F6F9"`
  - `backgroundTextStyle`: `"dark"`
- **`tabBar`**：
  - `backgroundColor`: `"#FFFFFF"`
  - `borderStyle`: `"black"`（浅色模式下呈现淡灰细顶线）
  - `color`: `"#64748B"`
  - `selectedColor`: `"#16A34A"`

### 3.2 自定义导航栏（`CustomNavbar.vue`）
支持两种视觉变体以匹配「绿茵头图 + 纯白清爽内页」策略：
- **`variant="hero"`**（用于首页 `pages/home/index`、个人中心 `pages/profile/index`）：背景与绿茵头图无缝衔接（`#16A34A` 或透明融入渐变头图），标题文字纯白 `#FFFFFF`（同步配合页面 `navigationBarTextStyle: "white"` 以使微信右上角胶囊图标保持白色）。
- **`variant="light"`**（默认，用于比赛列表 `pages/match/list`、数据榜单 `pages/stats/leaderboard`）：纯白背景 `#FFFFFF`、底部 `1rpx solid var(--color-divider)`、标题文字深炭黑 `#0F172A`（胶囊图标保持黑色）。

### 3.3 重点页面视觉规范
1. **首页（`pages/home/index.vue`）**
   - 顶部 Hero 区：采用 `--gradient-hero` 活力绿茵渐变 + 纯白问候语与分舵胶囊选择器，底部带柔和圆角弧度或卡片上浮重叠效果，自然过渡到 `#F4F6F9` 画布。
   - 数据概览卡 & 即将开赛卡片：纯白卡片 + 清晰的数字排版，报名中用绿茵软底标签，满员/候补用阳光橙软底标签。
2. **个人中心（`pages/profile/index.vue`）**
   - 顶部球员资料头图：采用 `--gradient-hero` 绿茵渐变配白色昵称/位置徽章，下方菜单列表与数据块为纯白圆角卡片。
3. **登录/入队页（`pages/login/index.vue`）**
   - 浅色清爽底 + 顶部绿茵品牌视觉区 + 纯白表单卡片，输入框清晰可见（`--color-bg-input`），主提交按钮使用 `--gradient-primary` + `--shadow-primary`。
4. **比赛列表 / 详情 / 创建（`pages/match/*`）**
   - 纯白头部与过滤 Tabs（选中项绿茵下划线或软底胶囊），状态区分清晰；「立即报名」主 CTA 用绿茵渐变，「加入候补」用阳光橙，取消/请假用柔和危险红描边按钮。
5. **数据榜单与球员统计（`pages/stats/leaderboard.vue`、`PlayerStatsDetail.vue`）**
   - 浅灰画布 + 纯白榜单卡片；前三名（金/银/铜或阳光橙冠军徽章）在白底上使用高辨识度暖色徽章与加粗数字。
6. **战术板与阵容页（`pagesTactical/lineup/board.vue`、`view.vue`、`PitchBoard.vue`、`FormationSelector.vue`、`PlayerListDrawer.vue`）**
   - 外壳页面、顶部信息条、阵型选择器、底部操作栏及球员抽屉全部切为浅色主题（`#F4F6F9` 底 + `#FFFFFF` 浮层）。
   - `PitchBoard.vue` 球场草皮 Canvas 保持鲜亮草地绿条纹与清晰白线，并给球场外框加柔和圆角阴影，使绿茵球场在浅色底上成为绝对视觉焦点。
7. **管理后台页面（`pagesAdmin/admin/*`）**
   - 比分记录、球员管理、球衣统计统一采用浅灰画布 + 纯白分组卡片 + 清晰状态标签，确保表单录入与批量审核在浅色下无任何对比度缺失。

### 3.4 `wot-design-uni` 组件库主题对齐
针对当前项目实际使用的 `wd-*` 组件（`wd-icon`、`wd-button`、`wd-input`、`wd-popup`、`wd-loading`、`wd-radio`、`wd-input-number`、`wd-action-sheet`、`wd-textarea`、`wd-picker`、`wd-datetime-picker`、`wd-checkbox`、`wd-pagination`）：
- 在全局样式中覆盖 `wot-design-uni` 的 CSS 主题变量（如 `--wot-color-theme: #16A34A`、`--wot-color-success: #16A34A`、`--wot-color-warning: #F59E0B`、`--wot-color-danger: #EF4444` 等），确保表单控件、弹窗、加载态与自定义样式浑然一体。
- 清理各页面中原先为了适配深色背景而对 `wd-*` 组件写的强制深色覆写样式（如深色弹窗底色、白色强行覆写文字等）。

---

## 4. 改造清单与硬编码色值收敛范围

以下为 `client-mp/src` 内需统一改造与清理硬编码色值的文件清单（共 21 个核心文件）：

| 层级 | 文件路径 | 当前硬编码色值数 | 改造要点 |
| :--- | :--- | :---: | :--- |
| **全局配置** | `client-mp/src/pages.json` | — | 切换导航栏、页面底色、TabBar 为浅色绿茵配置；首页/个人中心配置白色胶囊文字 |
| | `client-mp/src/styles/global.scss` | — | 替换为完整浅色 Design Tokens、`wot-design-uni` 主题变量、重写 `.glass-card` 与工具类 |
| | `client-mp/src/uni.scss` | — | 对齐 `$uni-color-primary` 等内置变量为 `#16A34A` 体系 |
| **核心页面** | `client-mp/src/pages/login/index.vue` | 56 | 全量替换深色硬编码背景/边框/文字为浅色 Tokens |
| | `client-mp/src/pages/match/detail.vue` | 28 | 替换卡片/状态徽章/弹窗/底部操作栏硬编码色值 |
| | `client-mp/src/pages/match/list.vue` | 18 | 切浅色头部、筛选 Tab、比赛卡片与状态色 |
| | `client-mp/src/pages/home/index.vue` | 14 | 升级活力绿茵头图 + 浅色数据卡与比赛卡 |
| | `client-mp/src/pages/profile/index.vue` | 11 | 升级活力绿茵头图 + 浅色菜单卡片 |
| | `client-mp/src/pages/lineup/history.vue` | 8 | 收敛历史阵容卡片硬编码色值 |
| | `client-mp/src/pages/stats/leaderboard.vue` | 5 | 切浅色榜单与前三名荣誉高亮 |
| | `client-mp/src/pages/match/create.vue` | 4 | 清理表单深色覆盖，切浅色表单卡片 |
| **公共组件** | `client-mp/src/components/CustomNavbar.vue` | 3 | 新增 `variant`（`light` / `hero`）支持，移除 `#16213e` 硬编码 |
| | `client-mp/src/components/PlayerStatsDetail.vue` | 7 | 切浅色统计详情弹窗与数据条 |
| **战术板模块** | `client-mp/src/pagesTactical/lineup/board.vue` | 21 | 外壳、工具栏、底部按钮栏全量切浅色 |
| | `client-mp/src/components/tactical/PitchBoard.vue` | 21 | 保留/提亮鲜亮草皮 Canvas，容器与非草皮 UI 切浅色 |
| | `client-mp/src/pagesTactical/lineup/view.vue` | 19 | 阵容查看页外壳与信息卡切浅色 |
| | `client-mp/src/components/tactical/PlayerListDrawer.vue` | 12 | 抽屉背景、列表项、搜索框切浅色 |
| | `client-mp/src/components/tactical/FormationSelector.vue` | 11 | 阵型选择器切浅色选中胶囊 |
| **管理端模块** | `client-mp/src/pagesAdmin/admin/players.vue` | 18 | 球员管理列表、角色标签、操作按钮切浅色 |
| | `client-mp/src/pagesAdmin/admin/uniform-stats.vue` | 15 | 球衣统计图表/列表切浅色（保留球衣实色示意） |
| | `client-mp/src/pagesAdmin/admin/match-stats.vue` | 2 | 比分记录表单切浅色 |

---

## 5. 验收标准（Acceptance Criteria）

1. **视觉与对比度**：
   - 所有页面在浅色背景下无“白字配白底”“浅灰边框/图标不可见”或残留深紫蓝 `#1A1A2E` / `#16213E` / `#0F3460` 色块的问题。
   - 正文与主背景对比度 ≥ 4.5:1，绿茵头图与纯白文字对比度清晰锐利。
   - 首页与个人中心顶部绿茵头图与微信原生状态栏/胶囊按钮（白色图标）自然衔接，其余页面导航栏与黑色胶囊按钮自然衔接。
2. **Design Tokens 收敛度**：
   - 除战术板球场草皮 Canvas 绘制色、球衣实体颜色示意、金银铜勋章色外，业务页面与组件中不再存在散落的深色硬编码色值（`#1A1A2E`、`#16213E`、`#0F3460`、`#232946`、`rgba(255,255,255,0.0x)` 等清零）。
3. **组件库一致性**：
   - `wot-design-uni` 弹窗（`wd-popup` / `wd-action-sheet`）、选择器（`wd-picker` / `wd-datetime-picker`）、表单控件（`wd-input` / `wd-radio` / `wd-checkbox`）和按钮（`wd-button`）均自然融入浅色绿茵主题。
4. **构建与回归**：
   - `client-mp` 的 TypeScript 类型检查、现有单元测试及微信小程序构建（`npm run build:mp-weixin`）全部通过，无新增告警或样式编译报错。
