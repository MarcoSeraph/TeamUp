# 实施计划：TeamUp 数据库表规范重命名（`tu_<业务域>_<实体>`）

## Goal Description

基于已生成的规格文档 [261216_table_naming_refactor.md](file:///Users/cenliambenu/personal-project/TeamUp/docs/01_spec/261216_table_naming_refactor.md)，将 TeamUp 本机 MySQL 数据库中的现有 **8 张表**统一按 `tu_<业务域>_<实体>` 三段式规范重命名，并同步更新初始化脚本、启动幂等迁移脚本、全部 10 个后端 Action 的 SQL、单元测试及架构文档。

本次改造属于**纯存储层表名重构**：
- **保持不变**：所有对外 HTTP API 路由、JSON 响应结构、WebSocket/SSE 事件以及前端（`client/`）和小程序（`client-mp/`）代码；
- **明确不做**：多租户架构改造（不新增租户表或 `club_id` 隔离）、线上生产备份/双写方案。

---

## User Review Required

> [!IMPORTANT]
> 请在批准实施前确认以下 3 项关键设计：
>
> 1. **8 张表最终映射清单**：
>    - `user` → `tu_sys_user`
>    - `branch` → `tu_club_branch`
>    - `match` → `tu_match_info`
>    - `attendance` → `tu_match_attendance`
>    - `lineup` → `tu_match_lineup`
>    - `lineup_player` → `tu_match_lineup_player`
>    - `match_player_stats` → `tu_match_player_stats`
>    - `finance` → `tu_fin_record`
> 2. **启动自动迁移兼容（关键发现）**：[app.js](file:///Users/cenliambenu/personal-project/TeamUp/app.js#L48-L51) 在每次启动服务时会自动执行 `runMigrations()`。因此会在 [migrate.js](file:///Users/cenliambenu/personal-project/TeamUp/src/db/migrate.js) 最前面增加一段**幂等的旧表重命名逻辑**（查询 `information_schema.TABLES`，仅当旧表存在且新表不存在时执行 `RENAME TABLE`），随后所有增量 DDL 统一指向 `tu_*` 新表名。这样无论本机当前是旧表库、已迁移库还是空库，启动均零报错。
> 3. **顺手补齐 [init.sql](file:///Users/cenliambenu/personal-project/TeamUp/db/init.sql)**：将原先缺少的 `tu_match_player_stats`、`tu_club_branch` 及增量字段（`openid`、`branch_id`、`end_time`、`type`、`guests_count`、`ability_tier` 等）补齐，确保空库执行 `init.sql` 即可得到完整 8 张新表。

---

## Proposed Changes

按依赖关系自底向上分为 **4 个阶段**，每个阶段控制在 3~5 个文件以内，并设有验证检查点。

```mermaid
flowchart LR
    P1["Phase 1: DB Schema & 幂等迁移"] --> P2["Phase 2: 核心域 Actions (5 files)"]
    P2 --> P3["Phase 3: 比赛与财务 Actions (5 files)"]
    P3 --> P4["Phase 4: 测试、文档与全量验收"]
```

---

### Phase 1: 数据库 Schema 与幂等迁移底座

#### [MODIFY] [migrate.js](file:///Users/cenliambenu/personal-project/TeamUp/src/db/migrate.js)
- 在 `runMigrations()` 顶部新增 `LEGACY_TABLE_RENAMES` 映射与 `renameLegacyTables()` 步骤：
  ```js
  const LEGACY_TABLE_RENAMES = [
    ['user', 'tu_sys_user'],
    ['branch', 'tu_club_branch'],
    ['match', 'tu_match_info'],
    ['attendance', 'tu_match_attendance'],
    ['lineup', 'tu_match_lineup'],
    ['lineup_player', 'tu_match_lineup_player'],
    ['match_player_stats', 'tu_match_player_stats'],
    ['finance', 'tu_fin_record'],
  ];
  ```
- 通过 `information_schema.TABLES` 检查 `TABLE_SCHEMA = DATABASE()`：若旧表存在且新表不存在，则执行 ``RENAME TABLE `old` TO `new` ``；若新表已存在则跳过（保证幂等）。
- 将后续所有 21 条增量迁移 SQL 中的表名统一替换为对应的 `tu_*` 新表名。

#### [MODIFY] [init.sql](file:///Users/cenliambenu/personal-project/TeamUp/db/init.sql)
- 将现有 6 张建表语句替换为新表名并补齐缺失字段（如 `tu_sys_user` 补 `openid`、`ability_tier`、`branch_id`、`position VARCHAR(255)`；`tu_match_info` 补 `end_time`、`type`、`branch_id`；`tu_match_attendance` 补 `guests_count`）。
- 补齐 `tu_match_player_stats` 和 `tu_club_branch`（含 5 个默认分舵初始数据），使空库初始化与当前实际结构 100% 一致。

#### [MODIFY] [migrate_flip_pos_x.sql](file:///Users/cenliambenu/personal-project/TeamUp/db/migrate_flip_pos_x.sql)
- `UPDATE lineup_player` → `UPDATE tu_match_lineup_player`

#### [MODIFY] [migrate_wx_login.sql](file:///Users/cenliambenu/personal-project/TeamUp/db/migrate_wx_login.sql)
- ``ALTER TABLE `user` `` → ``ALTER TABLE `tu_sys_user` ``

> **Checkpoint 1**：运行 `node src/db/migrate.js` 两次验证本机库平滑重命名与幂等性，检查 `SHOW TABLES` 恰好为 8 张 `tu_*` 新表。

---

### Phase 2: 后端 Actions（Batch A — 账号、分舵、球员、队服、首页）

#### [MODIFY] [auth.action.js](file:///Users/cenliambenu/personal-project/TeamUp/src/action/auth.action.js)
- 替换全部 ~16 处 SQL 引用：`user` → `tu_sys_user`、`branch` → `tu_club_branch`。

#### [MODIFY] [branch.action.js](file:///Users/cenliambenu/personal-project/TeamUp/src/action/branch.action.js)
- 替换全部 ~2 处 SQL 引用：`branch` → `tu_club_branch`。

#### [MODIFY] [player.action.js](file:///Users/cenliambenu/personal-project/TeamUp/src/action/player.action.js)
- 替换全部 ~9 处 SQL 引用：`user` → `tu_sys_user`、`branch` → `tu_club_branch`、`attendance` → `tu_match_attendance`、`match` → `tu_match_info`、`match_player_stats` → `tu_match_player_stats`（按实际出现逐条核对）。

#### [MODIFY] [uniform.action.js](file:///Users/cenliambenu/personal-project/TeamUp/src/action/uniform.action.js)
- 替换全部 ~3 处 SQL 引用：`user` → `tu_sys_user`。

#### [MODIFY] [home.action.js](file:///Users/cenliambenu/personal-project/TeamUp/src/action/home.action.js)
- 替换全部 ~4 处 SQL 引用：`match` → `tu_match_info`、`attendance` → `tu_match_attendance`、`user` → `tu_sys_user`、`finance` → `tu_fin_record`（按实际出现逐条核对）。

> **Checkpoint 2**：grep 检查上述 5 个文件无旧表名 SQL 残留。

---

### Phase 3: 后端 Actions（Batch B — 比赛、接龙、战术板、数据榜、队费）

#### [MODIFY] [match.action.js](file:///Users/cenliambenu/personal-project/TeamUp/src/action/match.action.js)
- 替换全部 ~10 处 SQL 引用（`match`、`attendance`、`user`、`branch`、`lineup`、`match_player_stats` 等）。

#### [MODIFY] [attendance.action.js](file:///Users/cenliambenu/personal-project/TeamUp/src/action/attendance.action.js)
- 替换全部 ~20 处 SQL 引用（`attendance`、`match`、`user` 等）。

#### [MODIFY] [lineup.action.js](file:///Users/cenliambenu/personal-project/TeamUp/src/action/lineup.action.js)
- 替换全部 ~32 处 SQL 引用（`lineup`、`lineup_player`、`match`、`attendance`、`user` 等）。

#### [MODIFY] [stats.action.js](file:///Users/cenliambenu/personal-project/TeamUp/src/action/stats.action.js)
- 替换全部 ~10 处 SQL 引用（`match_player_stats`、`match`、`attendance`、`user` 等）。

#### [MODIFY] [finance.action.js](file:///Users/cenliambenu/personal-project/TeamUp/src/action/finance.action.js)
- 替换全部 ~4 处 SQL 引用（`finance`、`match`、`user` 等）。

> **Checkpoint 3**：全局正则扫描 `src/` 与 `db/`，确认旧表名 SQL 残留为 0。

---

### Phase 4: 单元测试、架构文档与计划归档

#### [MODIFY] [wx-login.test.js](file:///Users/cenliambenu/personal-project/TeamUp/src/action/__tests__/wx-login.test.js)
- 将第 280 行 `expect(callAt(2).sql).toContain('UPDATE \`user\` SET username')` 更新为 `tu_sys_user`；同步检查其余 6 个测试文件注释与断言。

#### [MODIFY] [system_modules.md](file:///Users/cenliambenu/personal-project/TeamUp/docs/system_modules.md)
- 更新文档中所有表名为 `tu_*` 新表名，补充 `tu_club_branch` 表结构说明（从 7 表更新为 8 表）。

#### [NEW] [261216_table_naming_refactor_plan.md](file:///Users/cenliambenu/personal-project/TeamUp/docs/03_plans/261216_table_naming_refactor_plan.md)
- 批准执行后，将本实施计划归档到仓库的 `docs/03_plans/` 目录以便版本管理。

---

## Verification Plan

### Automated Tests
1. **全量单元测试**：
   ```bash
   npm test
   ```
   预期结果：8 个测试文件、67 个测试用例全部通过（0 failed）。
2. **静态 SQL 旧表名残留检查**：
   ```bash
   grep -rniE "(from|into|update|join|table(\s+if\s+not\s+exists)?)\s+\`?(user|match|attendance|finance|lineup|lineup_player|match_player_stats|branch)\`?(\s|$|,|\()" src db
   ```
   预期结果：除 `src/db/migrate.js` 中 `LEGACY_TABLE_RENAMES` 映射定义本身外，无任何旧表名命中。

### Local DB & Smoke Verification
1. **本机迁移幂等测试**：
   ```bash
   node src/db/migrate.js
   node src/db/migrate.js
   ```
   预期结果：首次执行将本机旧表重命名为 8 张 `tu_*` 表；第二次执行全部跳过、无报错。
2. **后端启动与接口冒烟**：
   - 运行 `npm run dev:server`，确认启动日志无 `[TeamUp] Migration failed on startup` 错误；
   - 发起核心接口请求（如 `GET /api/branch`、`POST /api/auth/login`、`GET /api/home`、`GET /api/match`）验证查询正常返回。
