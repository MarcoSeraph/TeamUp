# Spec: TeamUp 数据库表规范重命名（`tu_<业务域>_<实体>`）

- **日期**：2026-12-16
- **状态**：待审阅（Draft）
- **关联意图**：趁本机调试、尚未上线阶段，先完成现有 8 张 MySQL 数据表的规范重命名，为后续多租户架构改造奠定清晰的数据底座。

---

## 1. Objective（目标与范围）

### 1.1 背景与目标
当前数据库中的 8 张表（`attendance`、`branch`、`finance`、`lineup`、`lineup_player`、`match`、`match_player_stats`、`user`）均为裸表名：
- 缺少统一的项目前缀与业务域归属划分，后续扩展多租户与变现模块时难以维护；
- `user`、`match` 等表名与 MySQL 保留字冲突，编写 SQL 时强依赖反引号转义；
- `db/init.sql`（仅含 6 张表）与 `src/db/migrate.js`（增量补建了 `match_player_stats` 和 `branch`）定义分散。

本次改造的目标是将**现有全部 8 张数据表**统一重命名为 **`tu_<业务域>_<实体>`** 三段式规范表名，并同步更新项目中所有 SQL 查询、初始化/迁移脚本、自动化测试与系统文档，确保现有功能与前后端接口行为 100% 保持不变。

### 1.2 核心假设（Assumptions）
1. **环境假设**：项目当前仅在本机调试，尚未上线，无线上生产数据，无需零停机双写、生产备份或复杂回滚机制。
2. **契约假设**：本次属于纯存储层表名重构，所有 HTTP API 路由、请求/响应 JSON 字段、WebSocket/SSE 事件及前端/小程序代码均保持不变。
3. **语义假设**：保留现有 `branch`（校友分舵）业务语义，不在此阶段提前重构为 `club` 多租户模型，但通过将其归入 `club` 业务域（`tu_club_branch`）为下一步多租户改造预留自然扩展空间。
4. **临时脚本假设**：项目根目录下的 `tmp_*.js` 属于一次性历史导入/迁移临时脚本，默认不纳入本次核心改造验收范围（如后续需要保留可单独清理）。

> 如上述假设有误，请在审阅本 Spec 时指出。

### 1.3 范围边界（In Scope / Out of Scope）
- **In Scope**：
  - 确定并落地 8 张表的 `tu_<业务域>_<实体>` 规范命名映射；
  - 更新本地数据库迁移/重命名脚本（`src/db/migrate.js`）及初始化脚本（`db/init.sql`）；
  - 更新所有后端业务代码中对旧表名的 SQL 引用（`src/action/*.js` 等 10 个核心 Action 文件）；
  - 更新受影响的单元测试（`src/action/__tests__/*.test.js`）并确保全量测试通过；
  - 同步更新架构文档（如 `docs/system_modules.md`）。
- **Out of Scope**：
  - **不做**多租户架构改造（不新增租户表、不加 `club_id` 隔离字段或租户鉴权）；
  - **不新增**任何业务功能，**不改动**现有表字段结构、数据类型及业务逻辑；
  - **不改动**前端（`client/`）与小程序端（`client-mp/`）代码；
  - **不设计**线上生产环境零停机迁移或灾备方案。

---

## 2. 目标命名规范与 8 表映射

### 2.1 命名规则
- 格式：`tu_<业务域>_<实体>`
- 字符集：全小写英文字母 + 下划线（`snake_case`），统一使用**单数**形式（专有复数概念 `stats` 除外）。
- 业务域划分（兼顾现有模块与未来多租户/变现扩展）：
  - `sys`：平台/系统级基础实体（如用户账号，未来多租户下可跨俱乐部复用）
  - `club`：俱乐部/组织架构域（当前为分舵，未来可直接扩展 `tu_club_info`、`tu_club_member`）
  - `match`：比赛全生命周期域（活动、接龙、战术板、赛后数据）
  - `fin`：财务账本域（队费收支，未来可扩展 AA 账单、会员订单）

### 2.2 现有 8 张表映射清单

| 序号 | 原表名 | 目标新表名 | 业务域 | 中文说明 | 备注 |
| :---: | :--- | :--- | :---: | :--- | :--- |
| 1 | `user` | `tu_sys_user` | `sys` | 用户/球员表 | 消除 MySQL `user` 关键字冲突 |
| 2 | `branch` | `tu_club_branch` | `club` | 校友分舵表 | 归入 `club` 域，衔接后续多租户 |
| 3 | `match` | `tu_match_info` | `match` | 比赛/活动主表 | 消除 MySQL `match` 保留字冲突 |
| 4 | `attendance` | `tu_match_attendance` | `match` | 比赛接龙/候补表 | 明确归属比赛域 |
| 5 | `lineup` | `tu_match_lineup` | `match` | 比赛战术阵容表 | 明确归属比赛域 |
| 6 | `lineup_player` | `tu_match_lineup_player` | `match` | 阵容球员站位表 | 明确归属比赛域 |
| 7 | `match_player_stats` | `tu_match_player_stats` | `match` | 赛后球员单场数据表 | 保持后缀语义并补齐 `tu_` 前缀 |
| 8 | `finance` | `tu_fin_record` | `fin` | 队费收支流水表 | 明确为流水记录实体 |

---

## 3. Tech Stack（技术栈）

- **后端**：Node.js + Koa 3 (`koa`, `koa-router`, `koa-bodyparser`, `@koa/cors`)
- **数据库**：MySQL 8.0+ (`mysql2/promise`)
- **测试框架**：Vitest 1.6 (`vitest`, `supertest`, `@vitest/coverage-v8`)
- **前端 / 小程序**（本次无代码改动，仅作为联调验证端）：Vue 3 + Vite + Vant 4 (`client/`)、微信小程序 (`client-mp/`)

---

## 4. Commands（常用命令）

```bash
# 运行全部自动化测试
npm test

# 执行本地数据库迁移脚本
node src/db/migrate.js

# 仅启动后端服务（热重载）
npm run dev:server

# 并行启动前后端开发服务
npm run dev

# 构建前端生产包
npm run build

# 启动微信小程序开发编译
npm run dev:mp
```

---

## 5. Project Structure（涉及目录与文件范围）

```text
TeamUp/
├── db/
│   ├── init.sql                      # 全量初始化建表 SQL（需同步新表名）
│   ├── migrate_flip_pos_x.sql        # 历史 SQL 脚本（需同步或标注）
│   └── migrate_wx_login.sql          # 历史 SQL 脚本（需同步或标注）
├── src/
│   ├── db/
│   │   ├── pool.js                   # MySQL 连接池（无表名）
│   │   └── migrate.js                # 幂等迁移脚本（需支持旧表平滑 RENAME 及新表创建）
│   ├── action/                       # 后端路由与 SQL 查询（全部 10 个业务 Action 文件）
│   │   ├── attendance.action.js      # ~20 处引用
│   │   ├── auth.action.js            # ~16 处引用
│   │   ├── branch.action.js          # ~2 处引用
│   │   ├── finance.action.js         # ~4 处引用
│   │   ├── home.action.js            # ~4 处引用
│   │   ├── lineup.action.js          # ~32 处引用
│   │   ├── match.action.js           # ~10 处引用
│   │   ├── player.action.js          # ~9 处引用
│   │   ├── stats.action.js           # ~10 处引用
│   │   ├── uniform.action.js         # ~3 处引用
│   │   └── __tests__/                # Vitest 单元测试（需同步断言中的表名）
│   └── middleware/                   # 鉴权与错误处理中间件（检查是否存在表名引用）
└── docs/
    ├── 01_spec/                      # 需求规格文档（本文件所在目录）
    ├── 02_tdd/                       # 技术设计文档（下一步 TDD 目录）
    ├── 03_plans/                     # 实施计划目录
    └── system_modules.md             # 系统模块与表结构文档（需同步更新）
```

---

## 6. Code Style（SQL 与代码风格约定）

- SQL 中的表名统一使用新表名（如 `tu_match_info`），表别名保持简短清晰（如 `m`、`u`、`a`、`lp`）。
- 建议在后端集中维护或严格统一表名书写（具体是否抽离表名常量将在 TDD 阶段设计确定）。
- 代码示例：

```sql
SELECT m.id, m.title, u.nickname AS creator_name
FROM tu_match_info m
JOIN tu_sys_user u ON m.creator_id = u.id
WHERE m.status = ?
ORDER BY m.match_date DESC;
```

---

## 7. Testing Strategy（测试与验证策略）

1. **单元测试（Vitest）**：运行 `npm test`，确保 `src/action/__tests__/` 下所有测试用例 100% 通过，且测试中对 SQL 字符串的 mock/断言已同步为新表名。
2. **静态残留扫描**：使用正则全局扫描 `src/` 和 `db/` 目录，确认 SQL 语句（`FROM` / `INTO` / `UPDATE` / `JOIN` / `TABLE`）中不再存在任何旧表名残留。
3. **本机数据库实跑验证**：
   - 场景 A（存量本地库）：对现有本机 MySQL 数据库运行迁移脚本，确认 8 张表无损重命名为新表名，且重复执行幂等不报错；
   - 场景 B（空库重建）：在全新空库执行 `db/init.sql`（及 `migrate.js`），确认 8 张新表可一键完整建出；
   - 冒烟联调：启动 `npm run dev:server`，验证登录、首页、比赛列表/接龙、战术板、排行榜、队费、分舵等核心接口返回正常。

---

## 8. Boundaries（边界约束）

- **Always do**：
  - 严格按照第 2.2 节的 8 张表映射执行，不擅自更改字段名、索引逻辑或业务行为；
  - 每次改造完成后运行 `npm test` 与静态 SQL 残留检查；
  - 保持 `src/db/migrate.js` 幂等可重复执行。
- **Ask first**：
  - 若需要修改表名映射中的任意一个名字（如 `tu_fin_record` 改为 `tu_fin_ledger`）；
  - 若发现某处 SQL 依赖了未记录的隐式外键、触发器、视图或定时脚本；
  - 若决定顺手删除根目录的 `tmp_*.js` 临时脚本。
- **Never do**：
  - 不在本次 PR/改造中夹带任何多租户（`club_id` / 租户表）逻辑；
  - 不修改任何对外 HTTP API 契约或前端/小程序页面逻辑；
  - 不在未通过测试的情况下跳过或删除失败用例。

---

## 9. Success Criteria（验收标准）

- [ ] 本机 MySQL 数据库中 8 张表全部重命名为 `tu_sys_user`、`tu_club_branch`、`tu_match_info`、`tu_match_attendance`、`tu_match_lineup`、`tu_match_lineup_player`、`tu_match_player_stats`、`tu_fin_record`，且原 8 张旧表不再存在。
- [ ] `db/init.sql` 与 `src/db/migrate.js` 均已同步为新表名，空库初始化与存量本地库迁移均可幂等成功执行。
- [ ] `src/` 与 `db/` 目录下通过正则扫描确认无任何旧表名 SQL 残留。
- [ ] `npm test` 全部测试通过（0 failed）。
- [ ] 本机启动 `npm run dev:server` 后，核心业务接口（登录、分舵、比赛、接龙、战术板、数据榜、队费、队服统计）联调无 SQL 报错。
- [ ] `docs/system_modules.md` 中的表名与 Schema 说明已同步更新。

---

## 10. Open Questions（待确认项）

1. **8 张表具体命名微调**：请确认第 2.2 节的映射是否完全符合你的预期（尤其是 `finance` → `tu_fin_record` 和 `branch` → `tu_club_branch`）。
2. **`db/init.sql` 是否补齐全量 8 表**：目前 `db/init.sql` 只有早期 6 张表（缺少 `match_player_stats` 和 `branch` 以及部分新增字段），是否借这次改名把 `db/init.sql` 一并同步为完整的最新 8 张新表定义？
