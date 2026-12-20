# 实施计划：TeamUp 小程序浅色活力主题改版

## 1. 概述与约束边界

- **关联 Spec**：[261219_mp_light_theme_redesign_spec.md](../01_spec/261219_mp_light_theme_redesign_spec.md)
- **关联 TDD**：[261220_mp_light_theme_redesign_tdd.md](../02_tdd/261220_mp_light_theme_redesign_tdd.md)
- **适用范围**：仅限小程序端 `client-mp/`（共 21 个核心文件）。
- **明确不做（Out of Scope）**：
  - 不修改 Web/H5 端（`client/`）与后端代码（`src/`、`db/`）。
  - 不新增 npm 依赖，不引入图片/自定义 TabBar 图标资源。
  - 不实现浅色/深色动态切换，不调整业务交互逻辑、路由结构与 API 契约。

### 1.1 强制遵循的 3 项 ADR 决策

| ADR 编号 | 架构决策 | 实施约束 |
| :--- | :--- | :--- |
| **ADR-001** | `page` 级 `--wot-*` CSS 变量映射 | 在 `client-mp/src/styles/global.scss` 的 `page` 选择器中统一声明 `--wot-color-theme` 等 10+ 核心变量；**禁止**在业务页面外层包裹 `<wd-config-provider>`，同时清理各页遗留的 `wd-*` 深色 `!important` 覆盖。 |
| **ADR-002** | 保留 `.glass-card` 类名切换为纯白实心卡片 | 不重命名业务模板中的 `.glass-card`，直接将其样式改为纯白背景 + `1rpx` 浅灰边框 + 轻阴影，并移除 `backdrop-filter: blur(20px)`；仅绿茵头图内部悬浮胶囊按需使用轻白透样式。 |
| **ADR-003** | `CustomNavbar` `light/hero` 双变体 + `pages.json` 胶囊反色 | `pages.json` 全局设为 `navigationBarTextStyle: "black"`，仅 `pages/home/index` 与 `pages/profile/index` 页面级覆写为 `"white"` 并传入 `<CustomNavbar variant="hero" />`；`match/list` 与 `stats/leaderboard` 保持默认 `variant="light"` 与黑色胶囊。 |

### 1.2 硬编码色值允许保留白名单

在各任务清理硬编码色值及最终静态巡检时，以下 4 类语义色值**允许保留**（其余散落暗色硬编码均须清零或收敛至语义 CSS 变量）：
1. **绿茵头图内悬浮胶囊**：仅限 `pages/home/index.vue` 与 `pages/profile/index.vue` 顶部 `--gradient-hero` 区域内的浅白透背景与边框（如 `rgba(255, 255, 255, 0.18)` / `rgba(255, 255, 255, 0.28)`）及纯白文字。
2. **战术板 Canvas 2D 绘图色**：`components/tactical/PitchBoard.vue` 中 Canvas API 绘图上下文色值（草皮绿基色、交替条纹、球场白线、GK/DEF/MID/FWD 棋子位置色、铭牌底色与文字色，因 Canvas 无法直接解析 CSS `var()`）。
3. **球衣实体颜色示意**：`pagesAdmin/admin/uniform-stats.vue` 中用于直观展示球队真实球衣配色的色块。
4. **榜单前三名勋章色**：`pages/stats/leaderboard.vue` 中的金/银/铜前三名荣誉标识色。

---

## 2. 阶段依赖图与里程碑总览

按 TDD 的 4 个 Phase 自底向上推进，拆分为 **13 个独立可提交的 Task**（每个实现任务聚焦 1~3 个关联文件，适合后续用 `/build` 逐个落地）：

```mermaid
flowchart TD
    subgraph P1["Phase 1: 基础设施与全局令牌"]
        T11["Task 1.1: pages.json 原生导航与 TabBar"]
        T12["Task 1.2: global.scss + uni.scss 令牌与 --wot-*"]
        T13["Task 1.3: CustomNavbar light/hero 双变体"]
        T11 --> T12 --> T13
    end

    subgraph P2["Phase 2: 4 个核心 Tab 页与登录入口"]
        T21["Task 2.1: home/index + profile/index (hero 头图)"]
        T22["Task 2.2: match/list (light 头部与筛选)"]
        T23["Task 2.3: stats/leaderboard + PlayerStatsDetail"]
        T24["Task 2.4: login/index (56 处硬编码清零)"]
    end

    subgraph P3["Phase 3: 业务二级页与战术板分包"]
        T31["Task 3.1: match/detail + match/create"]
        T32["Task 3.2: lineup/history + pagesTactical/lineup/view"]
        T33["Task 3.3: PitchBoard + FormationSelector + PlayerListDrawer"]
        T34["Task 3.4: pagesTactical/lineup/board"]
        T33 --> T34
    end

    subgraph P4["Phase 4: 管理分包与全量巡检收尾"]
        T41["Task 4.1: pagesAdmin/admin/* (3 页)"]
        T42["Task 4.2: 全量静态巡检、回归与视觉走查"]
        T41 --> T42
    end

    P1 --> P2
    P2 --> P3
    P3 --> P4
```

| 阶段 | 包含任务 | 覆盖文件数 | 可运行里程碑（Checkpoint） |
| :--- | :--- | :---: | :--- |
| **Phase 1** | Task 1.1 ~ 1.3 | 4 | 原生导航、TabBar、全局浅色 Tokens、`--wot-*` 映射、`.glass-card` 与 `CustomNavbar` 双变体全部生效，小程序可编译运行 |
| **Phase 2** | Task 2.1 ~ 2.4 | 6 | 登录页 + 4 个 Tab 主链路视觉定型，「绿茵头图 + 纯白内页」层次与微信胶囊配色完全协调 |
| **Phase 3** | Task 3.1 ~ 3.4 | 8 | 比赛报名/创建与战术板排阵/查看全流程无暗色残留，提亮后的草皮画布与浅色外壳协调 |
| **Phase 4** | Task 4.1 ~ 4.2 | 3 | 管理分包切浅完成；全站暗色硬编码静态巡检清零、`type-check`/`test`/`build:mp-weixin` 全绿、视觉走查通过 |

---

## 3. 详细任务清单（`/build` 执行单元）

> **通用验证命令基线**（均在 `client-mp/` 目录下执行，或从仓库根目录使用 `npm --prefix client-mp run ...`）：
> - 类型检查：`npm --prefix client-mp run type-check`
> - 单元测试：`npm --prefix client-mp run test`
> - 小程序构建：`npm --prefix client-mp run build:mp-weixin`

---

### Phase 1: 基础设施与全局令牌

#### - [x] Task 1.1: 切换 `pages.json` 原生导航栏、页面底色与 TabBar 配色
- **依赖**：无
- **预估规模**：XS（1 个文件）
- **涉及文件**：
  - `client-mp/src/pages.json`
- **具体改动要点**：
  1. `globalStyle` 切换为浅色配置：
     - `navigationBarBackgroundColor`: `"#FFFFFF"`（替换 `#16213E`）
     - `navigationBarTextStyle`: `"black"`（替换 `"white"`）
     - `backgroundColor`: `"#F4F6F9"`（替换 `#1A1A2E`）
     - `backgroundTextStyle`: 保持 `"dark"`
  2. `tabBar` 切换为浅色绿茵配置：
     - `backgroundColor`: `"#FFFFFF"`（替换 `#16213E`）
     - `borderStyle`: 保持 `"black"`
     - `color`: 保持 `"#64748B"`
     - `selectedColor`: `"#16A34A"`（替换 `#10B981`）
  3. 落实 **ADR-003**：仅为 `pages/home/index` 与 `pages/profile/index` 的 `style` 显式补充 `"navigationBarTextStyle": "white"`，确保微信右上角胶囊图标与绿茵头图反色协调；`pages/match/list`、`pages/stats/leaderboard` 及所有二级页/分包页均继承全局 `"black"`。
  4. **白名单边界**：不修改 `easycom`、路由路径、`subPackages` 结构及 `tabBar.list` 文案。
- **验收标准**：
  - [x] `pages.json` 为合法 JSON，无 `#16213E` / `#1A1A2E` / `#10B981` 残留。
  - [x] `home/index` 与 `profile/index` 显式声明 `navigationBarTextStyle: "white"`，其余页面继承 `"black"`。
- **验证命令**：
  ```bash
  grep -niE "(#16213e|#1a1a2e|#10b981)" client-mp/src/pages.json || echo "CLEAN"
  npm --prefix client-mp run build:mp-weixin
  ```

---

#### - [x] Task 1.2: 升级全局 Design Tokens、`--wot-*` 主题映射、`.glass-card` 与 `uni.scss`
- **依赖**：Task 1.1
- **预估规模**：S（2 个文件）
- **涉及文件**：
  - `client-mp/src/styles/global.scss`
  - `client-mp/src/uni.scss`
- **具体改动要点**：
  1. **`global.scss` — 语义化 Design Tokens（`page` 选择器）**：
     - 画布与表面：`--color-bg: #F4F6F9`、`--color-bg-card: #FFFFFF`、`--color-bg-elevated: #F8FAFC`、`--color-bg-input: #F1F5F9`、`--color-bg-subtle: #EEF2F6`、`--color-bg-mask: rgba(15, 23, 42, 0.45)`。
     - 品牌与活力色：`--color-primary: #16A34A`、`--color-primary-light: #22C55E`、`--color-primary-dark: #15803D`、`--color-primary-soft: rgba(22, 163, 74, 0.10)`、`--color-accent: #F97316`、`--color-accent-light: #FB923C`、`--color-accent-soft: rgba(249, 115, 22, 0.12)`。
     - 文字与语义色：`--color-text: #0F172A`、`--color-text-secondary: #475569`、`--color-text-muted: #94A3B8`、`--color-text-inverse: #FFFFFF`、`--color-text-inverse-secondary: rgba(255, 255, 255, 0.85)`；补齐 `--color-success/warning/danger/info` 及其 `*-soft` 令牌。
     - 边框、阴影与渐变：`--color-border: #E2E8F0`、`--color-divider: #F1F5F9`、`--shadow-card`、`--shadow-elevated`、`--shadow-primary`、`--gradient-hero`、`--gradient-primary`、`--gradient-accent`；移除旧 `--gradient-dark` 与暗色 `--glass-bg`/`--glass-border`/`--glass-shadow`。
  2. **`global.scss` — 落实 ADR-001（`page` 级 `--wot-*` 映射）**：
     - 在 `page` 选择器内补充 `--wot-color-theme: #16A34A`、`--wot-color-success: #16A34A`、`--wot-color-warning: #F59E0B`、`--wot-color-danger: #EF4444`、`--wot-color-title: #0F172A`、`--wot-color-content: #0F172A`、`--wot-color-secondary: #475569`、`--wot-color-aid: #94A3B8`、`--wot-color-border: #E2E8F0`、`--wot-color-border-light: #F1F5F9`、`--wot-color-bg: #F4F6F9`。
  3. **`global.scss` — 落实 ADR-002（`.glass-card` 切纯白实心卡片）**：
     - 保留 `.glass-card` 类名，样式改为 `background: var(--color-bg-card)`、`border: 1rpx solid var(--color-border)`、`border-radius: var(--radius-lg)`、`box-shadow: var(--shadow-card)`，移除 `backdrop-filter: blur(20px)`。
     - 更新 `@keyframes pulse-glow` 中 `rgba(16, 185, 129, ...)` 为活力绿茵 `rgba(22, 163, 74, ...)`；`.gradient-btn` 同步配合 `box-shadow: var(--shadow-primary)`。
  4. **`uni.scss` — 对齐内置 SCSS 变量**：
     - 将 `$uni-color-primary` / `$uni-color-success` 对齐为 `#16A34A`，`$uni-color-warning: #F59E0B`，`$uni-color-error: #EF4444`，文字/背景/边框变量对齐 `#0F172A` / `#475569` / `#94A3B8` / `#F4F6F9` / `#E2E8F0`；保留顶部 `@import "wot-design-uni/components/common/abstracts/variable";`。
- **验收标准**：
  - [x] `global.scss` 不再包含 `#1A1A2E`、`#16213E`、`#0F3460`、`#232946`、`rgba(22, 33, 62, ...)` 与 `backdrop-filter`。
  - [x] Spec 2.1 全部语义 Token 与 TDD 3.1.2 全部 `--wot-*` 变量均已定义。
  - [x] `uni.scss` 行为色对齐 `#16A34A` 体系且 SCSS 编译零告警。
- **验证命令**：
  ```bash
  grep -niE "(#1a1a2e|#16213e|#0f3460|#232946|backdrop-filter|rgba\(22,\s*33,\s*62)" client-mp/src/styles/global.scss || echo "CLEAN"
  npm --prefix client-mp run type-check
  npm --prefix client-mp run build:mp-weixin
  ```

---

#### - [x] Task 1.3: 改造 `CustomNavbar.vue` 支持 `light` / `hero` 双变体
- **依赖**：Task 1.2
- **预估规模**：XS（1 个文件）
- **涉及文件**：
  - `client-mp/src/components/CustomNavbar.vue`
- **具体改动要点**：
  1. 落实 **ADR-003**：扩展 `defineProps` 为 `withDefaults(defineProps<{ title: string; variant?: 'light' | 'hero' }>(), { variant: 'light' })`。
  2. 保持现有 `calcNavbarMetrics()`（`uni.getWindowInfo()` + `uni.getMenuButtonBoundingClientRect()`）逻辑与高度计算不变。
  3. 根节点按 `variant` 挂载样式类（如 `.custom-navbar--light` / `.custom-navbar--hero`）：
     - `light`（默认）：`background-color: var(--color-bg-card)`、`border-bottom: 1rpx solid var(--color-divider)`、标题色 `var(--color-text)`。
     - `hero`：与绿茵头图无缝衔接的背景（`background: var(--gradient-hero)` 或透明融入头图，需与 Task 2.1 中 `home/index` / `profile/index` 顶部衔接无色差，且无底部边线）、标题色 `var(--color-text-inverse)`。
  4. 彻底移除硬编码 `#16213e`、`rgba(255, 255, 255, 0.06)` 与硬编码 `#ffffff`（改用 `var(--color-text-inverse)`）。
- **验收标准**：
  - [x] `CustomNavbar` 未传 `variant` 时默认渲染 `light` 变体，既有 4 个调用方零破坏性变更。
  - [x] `CustomNavbar.vue` 无 `#16213e` 及 `rgba(255, 255, 255, 0.06)` 残留。
  - [x] `vue-tsc` 类型检查通过。
- **验证命令**：
  ```bash
  grep -niE "(#16213e|rgba\(255,\s*255,\s*255,\s*0\.0)" client-mp/src/components/CustomNavbar.vue || echo "CLEAN"
  npm --prefix client-mp run type-check
  npm --prefix client-mp run test
  npm --prefix client-mp run build:mp-weixin
  ```

#### Checkpoint 1（Phase 1 可运行里程碑）
- [x] Task 1.1 ~ 1.3 均已独立提交。
- [x] `npm --prefix client-mp run type-check`、`npm --prefix client-mp run test`、`npm --prefix client-mp run build:mp-weixin` 全绿。
- [ ] 微信开发者工具预览：原生导航栏、TabBar、全局浅灰底色及 `.glass-card` 已切至浅色基座。

---

### Phase 2: 4 个核心 Tab 页与登录入口

#### - [x] Task 2.1: 改造首页（`home/index.vue`）与个人中心（`profile/index.vue`）绿茵头图与浅色卡片
- **依赖**：Task 1.3
- **预估规模**：S（2 个文件）
- **涉及文件**：
  - `client-mp/src/pages/home/index.vue`
  - `client-mp/src/pages/profile/index.vue`
- **具体改动要点**：
  1. **导航与头图协同（ADR-003）**：
     - 两页均将 `<CustomNavbar ... />` 更新为 `<CustomNavbar title="TeamUp" variant="hero" />` 与 `<CustomNavbar title="我的" variant="hero" />`。
     - 顶部 Hero 区域采用 `var(--gradient-hero)` + 纯白标题（`var(--color-text-inverse)`）与半透明白副文案（`var(--color-text-inverse-secondary)`），底部通过柔和圆角或卡片上浮重叠过渡至 `var(--color-bg)`。
  2. **白名单边界（头图内悬浮胶囊）**：
     - 仅限头图内部的分舵切换胶囊、角色徽章允许使用浅白透玻璃样式（`rgba(255, 255, 255, 0.18)` + `1rpx solid rgba(255, 255, 255, 0.28)`）。
  3. **清理硬编码色值（home 14 处 + profile 11 处）**：
     - `home/index.vue`：将旧 `#10B981` / `rgba(16, 185, 129, ...)` / 暗底边框替换为 `--color-primary`、`--color-primary-soft`、`--color-accent`、`--color-accent-soft`；数据概览卡、快捷操作卡、即将开赛卡及 pending 锁定提示均使用纯白 `.glass-card` + 深炭字。
     - `profile/index.vue`：移除底部约 L952/L957 为深色模式写的 `background: transparent !important` 覆盖与暗色硬编码；资料编辑弹窗、菜单卡片、退出登录按钮（危险红语义）全部对齐浅色 Tokens。
- **验收标准**：
  - [x] 两页 `CustomNavbar` 均使用 `variant="hero"`，与 `pages.json` 白色胶囊匹配。
  - [x] 除头图内悬浮胶囊白名单外，两页无暗色硬编码及旧 `#10B981` 残留。
- **验证命令**：
  ```bash
  grep -niE "(#1a1a2e|#16213e|#0f3460|#232946|#10b981|rgba\(16,\s*185,\s*129)" client-mp/src/pages/home/index.vue client-mp/src/pages/profile/index.vue || echo "CLEAN"
  npm --prefix client-mp run type-check
  npm --prefix client-mp run build:mp-weixin
  ```

---

#### - [x] Task 2.2: 改造比赛列表页（`match/list.vue`）纯白头部、筛选 Tab 与赛事卡片
- **依赖**：Task 1.3
- **预估规模**：S（1 个文件）
- **涉及文件**：
  - `client-mp/src/pages/match/list.vue`
- **具体改动要点**：
  1. `<CustomNavbar title="比赛" />` 保持默认 `variant="light"`，与黑色胶囊对齐。
  2. **清理 18 处硬编码色值**：
     - 顶部筛选 Tabs 区域改为纯白底 + 底部分割线；选中项使用 `--color-primary` 文字/下划线或 `--color-primary-soft` 胶囊，未选中项使用 `--color-text-secondary`。
     - 赛事卡片状态标签统一语义：报名中用 `--color-success-soft` + `--color-success`，满员/候补用 `--color-accent-soft` + `--color-accent`，已结束/已取消用 `--color-bg-subtle` / `--color-danger-soft`。
     - 创建比赛悬浮按钮（如有）使用 `--gradient-primary` + `--shadow-primary`。
- **验收标准**：
  - [x] `match/list.vue` 无暗色硬编码与旧 `#10B981` / `rgba(255, 255, 255, 0.0x)` 残留。
  - [x] 筛选态与比赛状态标签在浅色背景下层次清晰。
- **验证命令**：
  ```bash
  grep -niE "(#1a1a2e|#16213e|#0f3460|#232946|#10b981|rgba\(255,\s*255,\s*255,\s*0\.0)" client-mp/src/pages/match/list.vue || echo "CLEAN"
  npm --prefix client-mp run type-check
  npm --prefix client-mp run build:mp-weixin
  ```

---

#### - [x] Task 2.3: 改造数据榜单（`stats/leaderboard.vue`）与球员统计弹窗（`PlayerStatsDetail.vue`）
- **依赖**：Task 1.3
- **预估规模**：S（2 个文件）
- **涉及文件**：
  - `client-mp/src/pages/stats/leaderboard.vue`
  - `client-mp/src/components/PlayerStatsDetail.vue`
- **具体改动要点**：
  1. **`leaderboard.vue`（5 处硬编码）**：
     - `<CustomNavbar title="数据" />` 保持默认 `variant="light"`。
     - 替换旧 `rgba(16, 185, 129, ...)` 高亮底色与阴影为 `--color-primary-soft`、`--shadow-primary`；硬编码 `#fff` 收敛为 `var(--color-text-inverse)`。
     - **白名单边界**：前三名金/银/铜勋章色允许保留具名实色，并确认在纯白卡片底色上具备高辨识度。
  2. **`PlayerStatsDetail.vue`（7 处硬编码）**：
     - 弹窗容器、头部摘要区、数据统计条、标签与分割线全部切至 `--color-bg-card` / `--color-bg-elevated` / `--color-border` / `--color-primary` / `--color-accent`。
     - 确保 `wd-popup` 内层无遗留深色底覆写。
- **验收标准**：
  - [x] 两文件无暗色硬编码与旧 `#10B981` / `rgba(16, 185, 129, ...)` 残留。
  - [x] 前三名荣誉徽章与个人统计弹窗在白底上清晰锐利。
- **验证命令**：
  ```bash
  grep -niE "(#1a1a2e|#16213e|#0f3460|#232946|#10b981|rgba\(16,\s*185,\s*129|rgba\(255,\s*255,\s*255,\s*0\.0)" client-mp/src/pages/stats/leaderboard.vue client-mp/src/components/PlayerStatsDetail.vue || echo "CLEAN"
  npm --prefix client-mp run type-check
  npm --prefix client-mp run build:mp-weixin
  ```

---

#### - [x] Task 2.4: 改造登录与入队页（`login/index.vue`）全量去暗色硬编码
- **依赖**：Task 1.2
- **预估规模**：M（1 个高密度文件，56 处硬编码）
- **涉及文件**：
  - `client-mp/src/pages/login/index.vue`
- **具体改动要点**：
  1. **整体浅色重构**：页面底色切为 `var(--color-bg)`；顶部品牌视觉区采用简洁活力绿茵元素（`--gradient-hero` 或清爽浅底 + 绿茵徽标）；表单主体采用纯白 `.glass-card` 圆角卡片。
  2. **彻底清理 56 处硬编码与历史 `!important`**：
     - 移除旧暗紫背景渐变、白色透明边框（`rgba(255, 255, 255, ...)`）、旧蓝色按钮投影（`rgba(47, 107, 255, 0.25) !important`）及为深色底强行覆写的输入框/按钮样式。
     - 输入框统一采用 `var(--color-bg-input)`（聚焦态切 `var(--color-bg-card)` + `var(--color-primary)` 边框）；主提交按钮统一采用 `var(--gradient-primary)` + `var(--shadow-primary)` + `var(--color-text-inverse)`。
  3. **三视图全覆盖**：核对「新队员快捷入队」「关联已有账号」「待审核锁定态（`pending`）」三个状态视图的文案、提示卡片、切换 Tab 与按钮，确保无任何白字配白底或灰字不可读。
- **验收标准**：
  - [x] `login/index.vue` 硬编码暗色与旧蓝色投影（`47, 107, 255`）全部清零。
  - [x] 三个业务视图（快捷入队 / 关联账号 / pending 锁定态）表单与按钮层次清晰，交互逻辑零改动。
- **验证命令**：
  ```bash
  grep -niE "(#1a1a2e|#16213e|#0f3460|#232946|47,\s*107,\s*255|rgba\(255,\s*255,\s*255,\s*0\.0)" client-mp/src/pages/login/index.vue || echo "CLEAN"
  npm --prefix client-mp run type-check
  npm --prefix client-mp run test
  npm --prefix client-mp run build:mp-weixin
  ```

#### Checkpoint 2（Phase 2 可运行里程碑）
- [x] Task 2.1 ~ 2.4 均已独立提交。
- [x] `npm --prefix client-mp run type-check`、`npm --prefix client-mp run test`、`npm --prefix client-mp run build:mp-weixin` 全绿。
- [ ] 微信开发者工具走查：登录页三视图 + 4 个 Tab 页核心主链路视觉定型，绿茵头图（白胶囊）与纯白内页（黑胶囊）无断层。

---

### Phase 3: 业务二级页与战术板分包

#### - [x] Task 3.1: 改造比赛详情（`match/detail.vue`）与创建比赛（`match/create.vue`）
- **依赖**：Task 1.2
- **预估规模**：M（2 个文件，28 + 4 处硬编码）
- **涉及文件**：
  - `client-mp/src/pages/match/detail.vue`
  - `client-mp/src/pages/match/create.vue`
- **具体改动要点**：
  1. **`match/detail.vue`（28 处硬编码）**：
     - 比赛信息 Hero 卡片、报名名单、请假名单、候补名单卡片与徽章全部收敛至浅色 Tokens。
     - 行动按钮语义对齐：「立即报名」用 `--gradient-primary` + `--shadow-primary`，「加入候补」用 `--gradient-accent` / `--color-accent`，取消/请假/取消比赛用柔和危险红描边或 `--color-danger`。
     - 清理内联 `custom-style` 中冗余的 `!important` 覆盖，确认 `wd-popup` / `wd-action-sheet` / `wd-button` 自动继承全局 `--wot-*` 浅色主题。
     - 底部固定操作栏改为纯白背景 + 顶部 `1rpx solid var(--color-border)` + 轻上阴影。
  2. **`match/create.vue`（4 处硬编码）**：
     - 移除约 L353/L357 针对深色背景的 `background: transparent !important` 覆盖。
     - 确认表单分组 `.glass-card`、`wd-input`、`wd-radio`、`wd-picker`、`wd-datetime-picker`、`wd-textarea` 在浅色下边界与占位符清晰可见。
- **验收标准**：
  - [x] 两文件无暗色硬编码与无必要的深色 `wd-*` 覆写。
  - [x] 报名/候补/请假/取消与创建比赛弹窗选择器在浅色下视觉统一。
- **验证命令**：
  ```bash
  grep -niE "(#1a1a2e|#16213e|#0f3460|#232946|#10b981|rgba\(255,\s*255,\s*255,\s*0\.0)" client-mp/src/pages/match/detail.vue client-mp/src/pages/match/create.vue || echo "CLEAN"
  npm --prefix client-mp run type-check
  npm --prefix client-mp run build:mp-weixin
  ```

---

#### - [x] Task 3.2: 改造历史阵容页（`lineup/history.vue`）与阵容查看页（`pagesTactical/lineup/view.vue`）
- **依赖**：Task 1.2
- **预估规模**：S（2 个文件，8 + 19 处硬编码）
- **涉及文件**：
  - `client-mp/src/pages/lineup/history.vue`
  - `client-mp/src/pagesTactical/lineup/view.vue`
- **具体改动要点**：
  1. **`lineup/history.vue`（8 处硬编码）**：
     - 移除 `var(--color-bg, #1A1A2E)` 中的暗色 fallback 值，改为纯 `var(--color-bg)`。
     - 历史阵容卡片、阵型标签、日期与操作入口全部收敛至浅色 Tokens。
  2. **`pagesTactical/lineup/view.vue`（19 处硬编码）**：
     - 移除 `var(--color-bg, #1A1A2E)`、`rgba(255, 255, 255, 0.08)` 边框与 `rgba(255, 255, 255, 0.05)` 暗底区块。
     - 顶部场次信息条、阵型标题、替补/球员列表 `.player-card.glass-card` 全面切为浅灰画布 + 纯白卡片。
- **验收标准**：
  - [x] 两文件无 `#1A1A2E`、`#16213E`、`rgba(255, 255, 255, 0.0x)` 残留。
  - [x] 阵容只读查看页与历史列表页在浅色下信息层级清晰。
- **验证命令**：
  ```bash
  grep -niE "(#1a1a2e|#16213e|#0f3460|#232946|rgba\(255,\s*255,\s*255,\s*0\.0)" client-mp/src/pages/lineup/history.vue client-mp/src/pagesTactical/lineup/view.vue || echo "CLEAN"
  npm --prefix client-mp run type-check
  npm --prefix client-mp run build:mp-weixin
  ```

---

#### - [x] Task 3.3: 改造战术板 Canvas 与配套控件（`PitchBoard`、`FormationSelector`、`PlayerListDrawer`）
- **依赖**：Task 1.2
- **预估规模**：M（3 个文件，21 + 11 + 12 处硬编码）
- **涉及文件**：
  - `client-mp/src/components/tactical/PitchBoard.vue`
  - `client-mp/src/components/tactical/FormationSelector.vue`
  - `client-mp/src/components/tactical/PlayerListDrawer.vue`
- **具体改动要点**：
  1. **`PitchBoard.vue`（21 处硬编码，含白名单）**：
     - **非 Canvas 容器**：外框切浅色容器，补充柔和圆角与 `var(--shadow-card)` / `var(--shadow-elevated)` 投影，使绿茵球场在 `#F4F6F9` 画布上成为视觉焦点。
     - **Canvas 2D 绘图区（白名单，建议收拢为顶部具名常量 `PITCH_COLORS`）**：
       - 草皮基色从偏暗森林绿 `#2d5a27` 提亮为日光草地绿 `#1E8E3E`，草坪交替条纹调整为更明快的明暗层（如 `rgba(255, 255, 255, 0.06)` / `rgba(0, 0, 0, 0.04)`），球场白线提升至 `rgba(255, 255, 255, 0.72)`（中圈/禁区线同步清晰化）。
       - 保留 GK（琥珀黄）、DEF（竞技蓝）、MID（翠绿）、FWD（活力红）棋子位置色语义，微调底部姓名铭牌背景与纯白文字（`#FFFFFF` 替代 `#E2E8F0`）确保日光草皮上高可读性。
  2. **`FormationSelector.vue`（11 处硬编码）**：
     - 移除 `var(--color-bg-card, #16213E)` 暗色 fallback 与 `rgba(255, 255, 255, 0.05)` 暗底胶囊。
     - 未选阵型胶囊用 `var(--color-bg-subtle)` + `var(--color-text-secondary)`，选中态用 `var(--color-primary-soft)` + `var(--color-primary)` 边框/文字。
  3. **`PlayerListDrawer.vue`（12 处硬编码）**：
     - 移除 `var(--color-bg-card, #16213E)`、暗底 `rgba(255, 255, 255, 0.05)` 分割线/输入框回退及 `background: transparent !important` 覆盖。
     - 抽屉面板切纯白 `var(--color-bg-card)`，搜索框切 `var(--color-bg-input)`，列表分割线切 `var(--color-divider)`。
- **验收标准**：
  - [x] `FormationSelector.vue` 与 `PlayerListDrawer.vue` 无 `#16213E` 及 `rgba(255, 255, 255, 0.0x)` 残留。
  - [x] `PitchBoard.vue` 草皮已提亮且 Canvas 色值收拢为具名常量，拖拽/点击交互逻辑零改动。
- **验证命令**：
  ```bash
  grep -niE "(#1a1a2e|#16213e|#0f3460|#232946|rgba\(255,\s*255,\s*255,\s*0\.0)" client-mp/src/components/tactical/FormationSelector.vue client-mp/src/components/tactical/PlayerListDrawer.vue || echo "CLEAN"
  grep -niE "#2d5a27" client-mp/src/components/tactical/PitchBoard.vue || echo "PITCH_BRIGHTENED"
  npm --prefix client-mp run type-check
  npm --prefix client-mp run build:mp-weixin
  ```

---

#### - [x] Task 3.4: 改造战术板编辑页（`pagesTactical/lineup/board.vue`）
- **依赖**：Task 3.3
- **预估规模**：S（1 个文件，21 处硬编码）
- **涉及文件**：
  - `client-mp/src/pagesTactical/lineup/board.vue`
- **具体改动要点**：
  1. 移除 `var(--color-bg, #1A1A2E)`、底部渐变遮罩 `linear-gradient(transparent, var(--color-bg, #1A1A2E) 30%)`、`rgba(255, 255, 255, 0.08)` 边框与 `rgba(255, 255, 255, 0.05)` 暗底区块。
  2. 顶部工具栏、阵型控制条、替补区与底部固定操作栏切换为浅灰画布 + 纯白面板 + `var(--color-border)` 描边。
  3. 清理不必要的 `!important` 按钮覆写，确保主保存按钮使用 `var(--gradient-primary)` + `var(--shadow-primary)`，次级操作按钮使用 `var(--color-bg-subtle)` + `var(--color-text)`，`wd-action-sheet` 自动呈现浅色样式。
- **验收标准**：
  - [x] `board.vue` 无 `#1A1A2E`、`#16213E`、`rgba(255, 255, 255, 0.0x)` 残留。
  - [x] 战术板完整排阵流程（选阵型、选人上场、保存/切换阵容）在浅色外壳下清晰协调。
- **验证命令**：
  ```bash
  grep -niE "(#1a1a2e|#16213e|#0f3460|#232946|rgba\(255,\s*255,\s*255,\s*0\.0)" client-mp/src/pagesTactical/lineup/board.vue || echo "CLEAN"
  npm --prefix client-mp run type-check
  npm --prefix client-mp run test
  npm --prefix client-mp run build:mp-weixin
  ```

#### Checkpoint 3（Phase 3 可运行里程碑）
- [x] Task 3.1 ~ 3.4 均已独立提交。
- [x] `npm --prefix client-mp run type-check`、`npm --prefix client-mp run test`、`npm --prefix client-mp run build:mp-weixin` 全绿。
- [ ] 主包所有页面与 `pagesTactical` 分包在微信开发者工具中走查无暗色残留，草皮画布与浅色外壳协调。

---

### Phase 4: 管理分包与全量巡检收尾

#### - [x] Task 4.1: 改造管理分包 3 页（`players.vue`、`uniform-stats.vue`、`match-stats.vue`）
- **依赖**：Task 1.2
- **预估规模**：M（3 个文件，18 + 15 + 2 处硬编码）
- **涉及文件**：
  - `client-mp/src/pagesAdmin/admin/players.vue`
  - `client-mp/src/pagesAdmin/admin/uniform-stats.vue`
  - `client-mp/src/pagesAdmin/admin/match-stats.vue`
- **具体改动要点**：
  1. **`players.vue`（18 处硬编码）**：
     - 移除 `rgba(255, 255, 255, 0.05)` 暗底区块及 L753 `background: transparent !important` 覆盖。
     - 统计条、筛选/搜索区、球员审核卡片、角色徽章（管理员/队长/队员）、通过/拒绝/编辑按钮全部收敛至语义 Tokens。
  2. **`uniform-stats.vue`（15 处硬编码，含白名单）**：
     - 删除 L264~L275 重复定义的局部浅色 CSS 变量块（`--color-bg: #F8FAFC` 等），直接继承 `global.scss` 单一事实来源，消除局部色差与冗余 `--glass-bg`。
     - 移除 L496 `background: transparent !important` 覆盖，将旧 `rgba(16, 185, 129, 0.1)` 与 `#818CF8` 标签收敛至 `--color-primary-soft` / `--color-info-soft` 等语义令牌。
     - **白名单边界**：保留用于展示球队真实球衣颜色的实色示意块。
  3. **`match-stats.vue`（2 处硬编码）**：
     - 比分录入卡片、标题条、进度/保存按钮及 `wd-input-number` 步进器全面对齐浅色 Tokens。
- **验收标准**：
  - [x] 3 个管理页无暗色硬编码与多余局部 CSS 变量覆写块。
  - [x] 球衣颜色示意清晰保留，审核/比分录入控件在浅色下对比度充足。
- **验证命令**：
  ```bash
  grep -niE "(#1a1a2e|#16213e|#0f3460|#232946|#10b981|rgba\(255,\s*255,\s*255,\s*0\.0)" client-mp/src/pagesAdmin/admin/players.vue client-mp/src/pagesAdmin/admin/uniform-stats.vue client-mp/src/pagesAdmin/admin/match-stats.vue || echo "CLEAN"
  npm --prefix client-mp run type-check
  npm --prefix client-mp run build:mp-weixin
  ```

---

#### - [x] Task 4.2: 全量暗色色值静态清零巡检、自动化回归与视觉走查验收
- **依赖**：Task 4.1（以及所有前置任务）
- **预估规模**：XS（验收闭环，仅在发现遗漏时补修）
- **涉及文件**：
  - 扫描范围：`client-mp/src/` 全量文件
  - 边界确认：`client/`、`src/`、`db/`（确认零变更）
- **具体验收步骤**：
  1. **自动化回归全绿**：依次执行 `type-check`、`test`、`build:mp-weixin`。
  2. **暗色硬编码全量 grep 巡检**：
     - 旧暗色主色（`#1A1A2E` / `#16213E` / `#0F3460` / `#232946` / `rgba(22, 33, 62`）：全站命中数必须为 **0**。
     - 暗底透明白边框（`rgba(255, 255, 255, 0.0x)`）：除白名单（`PitchBoard.vue` Canvas 绘制）外必须为 **0**。
     - 全局 `backdrop-filter`：全站命中数必须为 **0**（ADR-002）。
     - `<wd-config-provider`：全站命中数必须为 **0**（ADR-001）。
  3. **改动范围隔离校验**：确认 `git diff --name-only` 仅包含 `client-mp/`（及计划文档本身），未触碰 `client/` 或后端 `src/`。
  4. **人工视觉走查清单（TDD 6.2 节）**：在微信开发者工具及真机预览逐项核对 7 大页面域（首页、比赛列表/详情/创建、数据榜单/详情、我的/阵容历史、登录三视图、战术板/查看、管理端 3 页），确认无白字配白底、胶囊反色正确、下拉刷新圆点可见。
- **验收标准**：
  - [x] 全部 4 项静态 grep 巡检符合清零/白名单规则。
  - [x] `type-check`、`test`、`build:mp-weixin` 全部通过且零新增报错。
  - [ ] TDD 6.2 人工视觉走查清单 7 项全部通过（待用户在微信开发者工具/真机走查）。
- **验证命令**：
  ```bash
  # 1. 自动化回归
  npm --prefix client-mp run type-check
  npm --prefix client-mp run test
  npm --prefix client-mp run build:mp-weixin

  # 2. 旧暗色主色清零巡检（预期无输出）
  grep -rniE "(#1a1a2e|#16213e|#0f3460|#232946|rgba\(22,\s*33,\s*62|rgba\(15,\s*52,\s*96|rgba\(26,\s*26,\s*46)" client-mp/src || echo "DARK_HEX_CLEAN"

  # 3. 暗底透明白与 backdrop-filter 巡检（仅允许 PitchBoard.vue Canvas 命中）
  grep -rniE "(rgba\(255,\s*255,\s*255,\s*0\.0|backdrop-filter|wd-config-provider)" client-mp/src || echo "GLASS_CLEAN"

  # 4. 变更范围隔离校验（确认未改动 client/ 与 src/）
  git status --short
  ```

#### Checkpoint 4（Final 交付里程碑）
- [x] 全量 13 个 Task 均完成并提交。
- [ ] 自动化回归、静态巡检与人工视觉走查全部通过（自动化回归与静态巡检已通过，人工视觉走查待执行）。

---

## 4. 风险、缓解与回滚策略

| 风险 | 影响 | 缓解措施 |
| :--- | :---: | :--- |
| `wot-design-uni` 个别弹出层（如 `wd-picker` / `wd-action-sheet`）在微信小程序端未穿透 `page` 级 CSS 变量 | 中 | 在 Phase 1 完成后即刻在微信开发者工具验证 `wd-popup` 与 `wd-picker`；如遇根节点脱离 `page` 作用域，补充针对性全局类覆写而非逐页引入 `<wd-config-provider>`。 |
| `CustomNavbar` `variant="hero"` 与 `home/index`、`profile/index` 顶部渐变衔接出现 1px 接缝或色差 | 中 | `hero` 变体优先采用与头图同源渐变或透明定位融入头图容器，在 Task 2.1 中于 iOS/Android 模拟器双端核验。 |
| `login/index.vue` 硬编码密集（56 处），替换遗漏导致 `pending` 锁定态或关联账号表单文字不可见 | 高 | 单独拆分 Task 2.4，要求在微信开发者工具逐一验证三个视图状态。 |
| `PitchBoard.vue` 提亮草皮后导致部分位置棋子或白色线条对比度下降 | 低 | 保留位置色高饱和梯度并将草皮提亮幅度控制在 `#1E8E3E` 左右，铭牌改纯白字加深半透明底，在 Task 3.3 实测确认。 |

- **回滚策略**：本次改版纯前端样式与配置变更，无数据库迁移、无 API 变动。按 Task 逐个原子提交，任一任务或阶段出现视觉回归均可直接 `git revert` 无损回退。
