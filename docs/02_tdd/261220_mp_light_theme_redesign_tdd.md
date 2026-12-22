# TeamUp 小程序浅色活力主题改版 - 技术设计文档 (TDD)

## 文档信息

| 项目 | 内容 |
| :--- | :--- |
| 文档编号 | TDD-20261220-001 |
| 功能名称 | 小程序端浅色活力主题改版（活力绿茵 + 阳光橙） |
| 关联 Spec | [261219_mp_light_theme_redesign_spec.md](../01_spec/261219_mp_light_theme_redesign_spec.md) |
| 适用端 | 小程序端 (`client-mp/`) |
| 创建日期 | 2026-12-20 |

---

## 1. 技术方案概述

### 1.1 架构分层图 (ASCII)

本次改版采用 **“单一事实来源（Design Tokens）向下穿透”** 的 4 层样式架构，消除散落在页面中的暗色硬编码与 `!important` 覆盖：

```text
+-------------------------------------------------------------------+
| Layer 1: 微信原生框架配置层 (client-mp/src/pages.json)               |
|  - globalStyle (纯白导航栏 / 黑色胶囊 / #F4F6F9 页面底色)            |
|  - tabBar (纯白底 / #64748B 未选 / #16A34A 绿茵选中态)               |
|  - 页面级覆写 (home & profile 声明 navigationBarTextStyle: "white") |
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
| Layer 2: 全局语义令牌与组件库映射层                                  |
|  - client-mp/src/styles/global.scss (page 选择器承载语义 CSS 变量)  |
|      |-- 业务语义 Tokens (--color-bg / --color-primary / --accent) |
|      |-- wot-design-uni 主题映射 (--wot-color-theme 等)             |
|      |-- 基础表面类 (.glass-card 切为纯白实心卡片)                   |
|  - client-mp/src/uni.scss (对齐 $uni-color-primary 等内置 SCSS 变量) |
+---------------------------------+---------------------------------+
                                  |
                  +---------------+---------------+
                  v                               v
+-----------------------------------+  +----------------------------+
| Layer 3: 公共组件与组件库层         |  | Layer 4: 业务页面与分包层   |
|  - CustomNavbar.vue (light/hero)  |  |  - 主包 8 页 (home/match/  |
|  - PlayerStatsDetail.vue          |  |    stats/profile/login/...) |
|  - wot-design-uni (wd-* 15类组件)  |  |  - pagesTactical 分包       |
|  - tactical/* (PitchBoard Canvas  |  |    (board / view)          |
|    + FormationSelector + Drawer)  |  |  - pagesAdmin 分包          |
|                                   |  |    (players/uniform/stats) |
+-----------------------------------+  +----------------------------+
```

### 1.2 核心样式穿透与导航协同流程图 (Mermaid)

```mermaid
flowchart TD
    A([小程序启动 / 页面进入]) --> B[读取 pages.json 原生窗口配置]
    B --> C{是否为 custom 导航页?}
    C -->|"是: home / profile"| D["原生胶囊设为 white\nCustomNavbar variant=hero"]
    C -->|"是: match/list / leaderboard"| E["原生胶囊设为 black\nCustomNavbar variant=light"]
    C -->|"否: 二级页与分包页"| F["使用原生纯白导航栏\n黑字 + 黑色胶囊"]
    D --> G[App.vue 注入 global.scss]
    E --> G
    F --> G
    G --> H[page 根作用域生效\n语义 Tokens + --wot-* 变量]
    H --> I[业务页面消费 var(--color-*)]
    H --> J["wot-design-uni (wd-*) 自动继承浅色绿茵主题"]
    I --> K{是否包含战术板 Canvas?}
    K -->|"是 (PitchBoard)"| L[外壳切浅色卡片 + Canvas 草皮提亮绘制]
    K -->|"否"| M[标准浅灰画布 + 纯白卡片渲染]
```

### 1.3 技术栈与变更范围总览

| 维度 | 当前实现 | 本次变更影响 |
| :--- | :--- | :--- |
| 框架与构建 | uni-app 3 + Vue 3.4 + Vite 5 + TS 5.6 | 无框架升级，无新增 npm 依赖 |
| UI 组件库 | `wot-design-uni` `^1.14.0`（已用 15 类 `wd-*` 组件） | 通过 `page` 级 `--wot-*` CSS 变量全局对齐浅色绿茵主题，移除页面内暗色 `!important` 覆盖 |
| 样式体系 | `global.scss`（CSS 变量）+ `uni.scss` + 273 处页面硬编码色值 | 全量升级为浅色语义 Tokens，收敛页面与组件内散落的硬编码色值 |
| 受影响端 | `client-mp/`（小程序端） | 仅改动 `client-mp/`；`client/`（H5）与 `src/`（后端）零改动 |

---

## 2. 数据库与后端设计

**本次不涉及（N/A）。** 本次为纯小程序前端视觉主题改版，不涉及任何数据库表结构变更、API 契约修改、后端 Koa Action/Service 改动或 WebSocket 协议调整。

---

## 3. 前端 / 小程序模块设计

### 3.1 核心机制设计

#### 3.1.1 语义化 Design Tokens 与旧变量平滑演进
- 在 `client-mp/src/styles/global.scss` 的 `page` 选择器中保留原有基础变量名（`--color-primary`、`--color-bg`、`--color-bg-card`、`--color-text` 等）并更新为 Spec 定义的浅色活力色值，同时增补软底色与反色语义令牌（`--color-primary-soft`、`--color-accent-soft`、`--color-success-soft`、`--color-warning-soft`、`--color-danger-soft`、`--color-info-soft`、`--color-bg-subtle`、`--color-text-inverse`、`--color-text-inverse-secondary`、`--shadow-primary`）。
- **`.glass-card` 语义平滑过渡**：保留 `.glass-card` 类名以免改动全部模板 class 引用，但其底层表现切换为浅色纯白实心卡片（白底 + `1rpx` 浅描边 + 轻阴影），并移除 `backdrop-filter: blur(20px)` 带来的小程序渲染开销与灰雾感。
- **头图内毛玻璃胶囊**：仅为绿茵渐变头图内部的悬浮胶囊（如首页分舵选择器、个人中心角色徽章）单独定义轻白透样式，不与全局 `.glass-card` 混用。

#### 3.1.2 `wot-design-uni` 主题变量全局映射机制
经核实，`wot-design-uni` v1.14.0 所有组件样式均基于 `--wot-*` CSS 变量并默认面向浅色背景。因此在 `global.scss` 的 `page` 作用域统一声明以下核心映射，即可零包裹层（无需逐页套 `<wd-config-provider>`）自动驱动全站 `wd-button`、`wd-input`、`wd-popup`、`wd-radio`、`wd-checkbox`、`wd-action-sheet`、`wd-picker`、`wd-datetime-picker`、`wd-loading`、`wd-pagination`：

| `wot-design-uni` 变量 | 映射目标语义 Token | 覆盖效果 |
| :--- | :--- | :--- |
| `--wot-color-theme` | `#16A34A` (`--color-primary`) | 主按钮、单选/复选选中态、激活标签统一为活力绿茵 |
| `--wot-color-success` | `#16A34A` (`--color-success`) | 成功反馈色对齐 |
| `--wot-color-warning` | `#F59E0B` (`--color-warning`) | 警告与满员提示色对齐 |
| `--wot-color-danger` | `#EF4444` (`--color-danger`) | 危险/删除按钮色对齐 |
| `--wot-color-title` | `#0F172A` (`--color-text`) | 弹窗/选择器标题深炭黑 |
| `--wot-color-content` | `#0F172A` (`--color-text`) | 表单输入与正文文字 |
| `--wot-color-secondary` | `#475569` (`--color-text-secondary`) | 次级说明与辅助文案 |
| `--wot-color-aid` | `#94A3B8` (`--color-text-muted`) | 占位符与弱提示文字 |
| `--wot-color-border` / `--wot-color-border-light` | `#E2E8F0` / `#F1F5F9` | 表单边框与列表分割线 |
| `--wot-color-bg` | `#F4F6F9` (`--color-bg`) | 控件禁用态/背景底色 |

#### 3.1.3 `CustomNavbar.vue` 与 `pages.json` 双变体协同契约
当前项目仅 4 个 Tab 页使用 `CustomNavbar.vue`（均启用 `navigationStyle: "custom"`），其变体与原生胶囊文字色严格配对：

| 页面 | `pages.json` `navigationBarTextStyle` | `CustomNavbar` `variant` | 导航背景与标题色 |
| :--- | :--- | :--- | :--- |
| `pages/home/index` | `"white"`（页面级显式覆写） | `"hero"` | 绿茵渐变衔接 + 纯白标题 |
| `pages/profile/index` | `"white"`（页面级显式覆写） | `"hero"` | 绿茵渐变衔接 + 纯白标题 |
| `pages/match/list` | 继承全局 `"black"` | `"light"`（默认） | 纯白 `#FFFFFF` + `#0F172A` 标题 + 底部细分割线 |
| `pages/stats/leaderboard` | 继承全局 `"black"` | `"light"`（默认） | 纯白 `#FFFFFF` + `#0F172A` 标题 + 底部细分割线 |
| 其余所有二级页与分包页 | 继承全局 `"black"` + 原生导航栏 | 不使用 `CustomNavbar` | 微信原生纯白导航栏 + 黑色标题与返回箭头 |

### 3.2 受影响文件结构与职责矩阵

```text
client-mp/src/
├── pages.json                                 # [配置] 全局/分包导航栏与 TabBar 浅色配置
├── uni.scss                                   # [样式] 对齐 uni 内置 SCSS 主题变量
├── styles/
│   └── global.scss                            # [核心] 浅色 Design Tokens + --wot-* 映射 + 表面类
├── components/
│   ├── CustomNavbar.vue                       # [组件] 新增 variant (light/hero) 变体
│   ├── PlayerStatsDetail.vue                  # [组件] 球员数据详情弹窗切浅色
│   └── tactical/
│       ├── PitchBoard.vue                     # [组件] 外壳切浅色 + Canvas 草皮提亮
│       ├── FormationSelector.vue              # [组件] 阵型选择器切浅色胶囊
│       └── PlayerListDrawer.vue               # [组件] 球员抽屉与搜索框切浅色
├── pages/
│   ├── home/index.vue                         # [Tab] 绿茵头图 + 浅色数据/赛事卡
│   ├── match/list.vue                         # [Tab] 纯白头部筛选 + 浅色比赛卡
│   ├── match/detail.vue                       # [二级] 比赛详情、排队/候补列表与操作栏切浅色
│   ├── match/create.vue                       # [二级] 创建比赛表单清理暗色覆盖、切浅色卡片
│   ├── stats/leaderboard.vue                  # [Tab] 浅色数据榜单 + 前三名暖色高亮
│   ├── profile/index.vue                      # [Tab] 绿茵资料头图 + 纯白菜单卡片
│   ├── lineup/history.vue                     # [二级] 历史阵容列表切浅色
│   └── login/index.vue                        # [入口] 登录/入队页全量去暗色硬编码
├── pagesTactical/lineup/
│   ├── board.vue                              # [分包] 战术板外壳/工具栏/操作栏切浅色
│   └── view.vue                               # [分包] 阵容只读查看页切浅色
└── pagesAdmin/admin/
    ├── players.vue                            # [分包] 球员管理列表/角色徽章/操作区切浅色
    ├── uniform-stats.vue                      # [分包] 球衣统计切浅色（保留球衣实色示意）
    └── match-stats.vue                        # [分包] 比分录入表单切浅色
```

### 3.3 重点与特殊模块设计

1. **登录/入队页 (`pages/login/index.vue`，当前含 56 处硬编码色值)**
   - 历史遗留最多暗色硬编码（包括暗紫背景渐变、白色透明边框、针对深色底强行覆写的输入框与按钮样式）。
   - 改造策略：顶部采用简洁的绿茵品牌视觉头区，主体表单切换为纯白圆角卡片 + `--color-bg-input` 浅灰输入框 + `--gradient-primary` 主按钮；等待审核锁定态（`pending`）同样切为浅色清晰提示卡。
2. **战术板 Canvas (`components/tactical/PitchBoard.vue` & `pagesTactical/lineup/*`)**
   - **容器与控件**：页面背景、阵型条、替补抽屉、底部保存栏全部使用 `--color-bg` / `--color-bg-card` / `--color-border`，彻底移除 `rgba(255, 255, 255, 0.05/0.15)` 暗色边框与渐变遮罩。
   - **Canvas 内部草皮提亮**：将原偏暗的森林绿底色（`#2d5a27`）提亮为更具日光球场感的鲜亮草地绿（建议基色 `#1E8E3E` 搭配更清晰的草坪交替条纹与 `rgba(255, 255, 255, 0.72)` 球场白线），为画布容器增加圆角与轻投影，使绿茵球场在 `#F4F6F9` 画布上形成强烈的视觉焦点。
   - **球员棋子色保留**：GK（琥珀黄）、DEF（竞技蓝）、MID（翠绿）、FWD（活力红）四类位置棋子在提亮后的草皮上依然具备高辨识度，保留位置色语义，仅微调底部姓名铭牌背景与白字可读性。
3. **硬编码色值允许保留白名单**
   - 并非所有 hex 色值都应强制替换为全局主题变量。以下 3 类语义实色允许以具名常量形式保留：
     1. `PitchBoard.vue` 的 Canvas 2D 绘图上下文色值（Canvas API 不直接解析 CSS `var()`）；
     2. `uniform-stats.vue` 中用于展示球队真实球衣颜色的色块示意；
     3. `leaderboard.vue` 中的金/银/铜前三名勋章色。

---

## 4. 关键架构决策记录 (ADR)

### ADR-001: 通过 `page` 级 `--wot-*` CSS 变量而非 `<wd-config-provider>` 定制组件库主题
- **状态**：Accepted
- **背景**：`client-mp` 有 14 个业务页面使用了 15 类 `wot-design-uni` 组件，此前在多页写了局部深色覆盖样式，维护成本高。
- **决策**：在 `global.scss` 的 `page` 选择器中统一覆盖 `--wot-color-theme` 等 10+ 核心 CSS 变量，零侵入所有页面模板。
- **影响**：一处修改全局生效、无额外 DOM 包裹层级、兼容 `wd-popup` / `wd-action-sheet` 等挂载节点；代价是仅支持单一浅色主题（与 Spec 非目标一致，无需动态运行时切肤）。
- **备选方案**：在每个页面最外层手动包裹 `<wd-config-provider :theme-vars="...">`（样板代码冗余，易遗漏分包页与新建页）。

### ADR-002: 保留 `.glass-card` 类名并将底层质感切换为纯白实心卡片
- **状态**：Accepted
- **背景**：项目中大量页面已引用 `.glass-card` 作为标准卡片容器；浅色模式下 `backdrop-filter: blur(20px)` 既无质感优势又消耗低端安卓机小程序渲染性能。
- **决策**：保持 `.glass-card` 类名兼容，将其样式切换为纯白底 + `1rpx` 浅灰边框 + 轻扩散阴影，移除 `backdrop-filter`。
- **影响**：降低模板改动面、提升滚动帧率与视觉锐度；仅在绿茵头图内部胶囊上按需使用半透明白底。
- **备选方案**：全站重命名为 `.surface-card`（改动面扩大但不产生额外用户价值）。

### ADR-003: `CustomNavbar` 引入 `variant="light" | "hero"` 双变体配合页面级胶囊色
- **状态**：Accepted
- **背景**：Spec 确立「活力绿茵头图 + 纯白清爽内页」层次，微信右上角原生胶囊图标颜色只能通过 `pages.json` 的 `navigationBarTextStyle` 控制，无法由 CSS 更改。
- **决策**：`pages.json` 全局设为 `navigationBarTextStyle: "black"`，仅对 `pages/home/index` 与 `pages/profile/index` 覆写为 `"white"`，并在对应页面传入 `CustomNavbar` 的 `variant="hero"`。
- **影响**：确保首页/个人中心的白色胶囊与绿茵头图无缝融合，其余页面的黑色胶囊与纯白导航栏高度一致。
- **备选方案**：全站统一纯白导航栏（牺牲了首页与个人中心的足球氛围与第一眼活力感）。

---

## 5. 非功能设计（性能、兼容性与可访问性）

- **渲染性能**：移除全局卡片的 `backdrop-filter: blur(20px)`，减少微信 WebView/Skyline 合成层开销；不新增任何图片或图标资源，主包与分包体积零增长。
- **平台兼容性**：
  - `CustomNavbar` 保持现有 `uni.getWindowInfo()` + `uni.getMenuButtonBoundingClientRect()` 动态胶囊高度计算逻辑不变，仅调整配色。
  - 验证 iOS 与 Android 真机/开发者工具下 `pages.json` 的 `navigationBarTextStyle: "white"`（首页/我的）与 `"black"`（其余页）均正确生效。
  - `pages.json` 下拉刷新圆点 `backgroundTextStyle` 保持 `"dark"`，确保在 `#F4F6F9` 浅灰底上清晰可见。
- **对比度与户外可读性**：
  - 主文字 `#0F172A` 在 `#FFFFFF` / `#F4F6F9` 上对比度 > 14:1，次级文字 `#475569` 对比度 > 7:1，均远超 WCAG AA（4.5:1）标准。
  - 主色 `#16A34A` 配纯白大号加粗按钮文字对比度满足大文本 AA 要求，户外球场强光环境下可读性显著提升。

---

## 6. 测试与验收策略

### 6.1 自动化回归与静态巡检
1. **类型检查**：在 `client-mp/` 执行 `npm run type-check`（`vue-tsc --noEmit`），确保新增 `CustomNavbar` props 等类型零错误。
2. **单元测试**：在 `client-mp/` 执行 `npm run test`（`vitest run`），确保现有单测全部通过。
3. **微信小程序构建**：在 `client-mp/` 执行 `npm run build:mp-weixin`，确保 SCSS 编译与分包构建零报错。
4. **暗色残留静态清零巡检**：使用正则 grep 扫描 `client-mp/src`，验证以下旧暗色色值出现次数为 **0**：
   - `#1A1A2E`、`#16213E`、`#0F3460`、`#232946`（忽略大小写）
   - 除白名单（绿茵头图内元素、PitchBoard Canvas）外的 `rgba(255, 255, 255, 0.0x)` 浅白暗底边框。

### 6.2 人工视觉走查清单（微信开发者工具 / 真机）
- **Tab 1 首页 (`home/index`)**：绿茵渐变头图与白色胶囊自然衔接、分舵选择器清晰、数据卡与赛事卡纯白锐利、pending 锁定态可读。
- **Tab 2 比赛 (`match/list`) & 详情 (`match/detail`) & 创建 (`match/create`)**：纯白导航栏与黑色胶囊一致、筛选 Tab 高亮清晰、报名中（绿）/满员候补（橙）/已取消（红）语义明确、日期/选择器弹窗全浅色无违和。
- **Tab 3 数据 (`stats/leaderboard`) & 详情 (`PlayerStatsDetail`)**：榜单前三名突出、个人统计弹窗浅色层次清晰。
- **Tab 4 我的 (`profile/index`) & 阵容历史 (`lineup/history`)**：绿茵资料头图 + 纯白菜单卡无断层。
- **入口页 (`login/index`)**：新队员快捷入队、关联已有账号、待审核状态三视图在浅色下输入框与按钮边界清晰。
- **战术板分包 (`pagesTactical/lineup/board` & `view`)**：浅色外壳衬托鲜亮草皮画布、阵型切换胶囊清晰、球员抽屉搜索与列表可读、操作菜单 (`wd-action-sheet`) 浅色正常。
- **管理分包 (`pagesAdmin/admin/*`)**：球员审核列表、比分录入表单、球衣统计在浅色下所有控件可辨识。

---

## 7. 分阶段实施计划

为保证每一阶段均可独立编译与视觉验证，按以下 4 个 Phase 推进：

| 阶段 | 范围与内容 | 里程碑验证 |
| :--- | :--- | :--- |
| **Phase 1: 基础设施与全局令牌** | 改造 `pages.json`、`global.scss`（Tokens + `--wot-*` 映射 + `.glass-card`）、`uni.scss`、`CustomNavbar.vue` | 小程序构建通过；TabBar、原生导航与自定义导航变体生效 |
| **Phase 2: 4 个核心 Tab 页与登录入口** | 改造 `home/index.vue`、`match/list.vue`、`stats/leaderboard.vue`、`profile/index.vue`、`login/index.vue`、`PlayerStatsDetail.vue` | 核心主链路视觉定型，验证绿茵头图 + 纯白内页整体观感 |
| **Phase 3: 业务二级页与战术板分包** | 改造 `match/detail.vue`、`match/create.vue`、`lineup/history.vue`、`pagesTactical/*` 与 `components/tactical/*`（含 `PitchBoard` 草皮提亮） | 报名/排阵全流程无暗色残留，战术板草皮与浅色外壳协调 |
| **Phase 4: 管理分包与全量巡检收尾** | 改造 `pagesAdmin/admin/*`（3 页）；执行暗色色值 grep 清零巡检、`type-check`、`test` 与 `build:mp-weixin` | 静态巡检清零、构建与单测全绿、视觉走查清单全部勾选 |

- **新增依赖**：无。
- **回滚策略**：本次改版纯前端样式与配置变更、无数据迁移，按 Phase 分批提交 Git，任一阶段均可直接 `git revert` 无损回滚。
