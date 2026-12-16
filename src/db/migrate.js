/**
 * Database migration script — TeamUp Schema & Idempotent Migrations.
 *
 * Step 0: Atomically rename legacy bare table names to `tu_<domain>_<entity>` if present.
 * Step 1+: Ensure all schema columns, tables, indexes, and seed data exist on the new table names.
 *
 * Usage: node src/db/migrate.js
 */
require('dotenv').config();
const pool = require('./pool');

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

const migrations = [
  {
    name: 'Add editor to tu_sys_user.role enum',
    sql: `ALTER TABLE \`tu_sys_user\`
          MODIFY COLUMN \`role\`
          ENUM('admin','captain','editor','member','pending')
          NOT NULL DEFAULT 'pending'
          COMMENT 'System role: admin=owner, captain=lineup manager, editor=recorder, member=player, pending=needs approval'`,
  },
  {
    name: 'Add type column to tu_match_info table',
    sql: `ALTER TABLE \`tu_match_info\`
          ADD COLUMN \`type\`
          ENUM('friendly','league','cup')
          NOT NULL DEFAULT 'friendly'
          COMMENT 'Match type: friendly / league / cup'`,
  },
  {
    name: 'Create tu_match_player_stats table',
    sql: `CREATE TABLE IF NOT EXISTS \`tu_match_player_stats\` (
            \`id\`       INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Record ID',
            \`match_id\` INT UNSIGNED NOT NULL COMMENT 'Match ID',
            \`user_id\`  INT UNSIGNED NOT NULL COMMENT 'Player ID',
            \`goals\`    INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Goals scored',
            \`assists\`  INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Assists',
            \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Created time',
            \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Updated time',
            PRIMARY KEY (\`id\`),
            UNIQUE KEY \`uk_match_user\` (\`match_id\`, \`user_id\`),
            KEY \`idx_user\` (\`user_id\`)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            COMMENT='Per-match player statistics (goals, assists)'`,
  },
  {
    name: 'Add end_time to tu_match_info table',
    sql: `ALTER TABLE \`tu_match_info\`
          ADD COLUMN \`end_time\` DATETIME NULL COMMENT 'Match end time'
          AFTER \`match_date\``,
  },
  {
    name: 'Add pending role to tu_sys_user table',
    sql: `ALTER TABLE \`tu_sys_user\`
          MODIFY COLUMN \`role\`
          ENUM('admin','captain','editor','member','pending')
          NOT NULL DEFAULT 'pending'
          COMMENT 'System role: admin=owner, captain=lineup manager, editor=recorder, member=player, pending=needs approval'`,
  },
  {
    name: 'Add guests_count to tu_match_attendance',
    sql: `ALTER TABLE \`tu_match_attendance\`
          ADD COLUMN \`guests_count\` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Number of non-member guests'
          AFTER \`status\``,
  },
  {
    name: 'Add captain to tu_sys_user.role enum',
    sql: `ALTER TABLE \`tu_sys_user\`
          MODIFY COLUMN \`role\`
          ENUM('admin','captain','editor','member','pending')
          NOT NULL DEFAULT 'pending'
          COMMENT 'System role: admin=owner, captain=lineup manager, editor=recorder, member=player, pending=needs approval'`,
  },
  {
    name: 'Add jersey_number to tu_sys_user',
    sql: `ALTER TABLE \`tu_sys_user\`
          ADD COLUMN \`jersey_number\` INT UNSIGNED DEFAULT NULL COMMENT 'Permanent jersey number'
          AFTER \`position\``,
  },
  {
    name: 'Create tu_match_lineup table',
    sql: `CREATE TABLE IF NOT EXISTS \`tu_match_lineup\` (
            \`id\`        INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Lineup ID',
            \`match_id\`  INT UNSIGNED NOT NULL COMMENT 'Match ID',
            \`formation\` VARCHAR(10) NOT NULL DEFAULT '4-4-2' COMMENT 'Formation e.g. 4-4-2, 3-5-2',
            \`team_size\` TINYINT UNSIGNED NOT NULL DEFAULT 11 COMMENT '8 or 11 players',
            \`status\`    ENUM('draft','published') NOT NULL DEFAULT 'draft' COMMENT 'Draft = editable, published = locked',
            \`notes\`     TEXT NULL COMMENT 'Captains tactical notes',
            \`created_by\` INT UNSIGNED NOT NULL COMMENT 'Creator user ID',
            \`published_at\` DATETIME NULL COMMENT 'When published',
            \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Created time',
            \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Updated time',
            PRIMARY KEY (\`id\`),
            KEY \`idx_match\` (\`match_id\`),
            KEY \`idx_match_status\` (\`match_id\`, \`status\`)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            COMMENT='Lineup versions for tactical board'`,
  },
  {
    name: 'Add set_number to tu_match_lineup table',
    sql: `ALTER TABLE \`tu_match_lineup\`
          ADD COLUMN \`set_number\` TINYINT UNSIGNED NOT NULL DEFAULT 1
          COMMENT 'Lineup set number (1-3 per match)'
          AFTER \`match_id\``,
  },
  {
    name: 'Add unique key uk_match_set on tu_match_lineup',
    sql: `ALTER TABLE \`tu_match_lineup\`
          ADD UNIQUE KEY \`uk_match_set\` (\`match_id\`, \`set_number\`)`,
  },
  {
    name: 'Create tu_match_lineup_player table',
    sql: `CREATE TABLE IF NOT EXISTS \`tu_match_lineup_player\` (
            \`id\`        INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Record ID',
            \`lineup_id\` INT UNSIGNED NOT NULL COMMENT 'Lineup ID',
            \`user_id\`   INT UNSIGNED NOT NULL COMMENT 'Player user ID',
            \`pos_x\`     DECIMAL(5,2) NOT NULL COMMENT 'X position 0-100%',
            \`pos_y\`     DECIMAL(5,2) NOT NULL COMMENT 'Y position 0-100%',
            \`position_label\` VARCHAR(10) DEFAULT NULL COMMENT 'Position label e.g. GK, CB, ST',
            \`jersey_number\`  INT UNSIGNED DEFAULT NULL COMMENT 'Jersey number snapshot',
            \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Created time',
            PRIMARY KEY (\`id\`),
            UNIQUE KEY \`uk_lineup_user\` (\`lineup_id\`, \`user_id\`),
            KEY \`idx_user\` (\`user_id\`)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            COMMENT='Player positions within a lineup'`,
  },
  {
    name: 'Modify tu_sys_user.position to VARCHAR(255) to support multiple positions',
    sql: `ALTER TABLE \`tu_sys_user\`
          MODIFY COLUMN \`position\` VARCHAR(255) DEFAULT NULL
          COMMENT 'Preferred playing positions, comma-separated e.g. GK,CB,CDM'`,
  },
  {
    name: 'Add ability_tier to tu_sys_user table',
    sql: `ALTER TABLE \`tu_sys_user\`
          ADD COLUMN \`ability_tier\` ENUM('A','B','C','D') NOT NULL DEFAULT 'C'
          COMMENT 'Player ability tier: A=core/key, B=excellent, C=regular, D=beginner'
          AFTER \`jersey_number\``,
  },
  {
    name: 'Add age column to tu_sys_user table',
    sql: `ALTER TABLE \`tu_sys_user\`
          ADD COLUMN \`age\` INT UNSIGNED DEFAULT NULL COMMENT 'Player age (年龄)'
          AFTER \`jersey_number\``,
  },
  {
    name: 'Add uniform and physical columns to tu_sys_user table',
    sql: `ALTER TABLE \`tu_sys_user\`
          ADD COLUMN \`height\` INT UNSIGNED DEFAULT NULL COMMENT 'Height in cm' AFTER \`jersey_number\`,
          ADD COLUMN \`weight\` DECIMAL(5,2) DEFAULT NULL COMMENT 'Weight in kg' AFTER \`height\`,
          ADD COLUMN \`shirt_size\` VARCHAR(10) DEFAULT NULL COMMENT 'Shirt size' AFTER \`weight\`,
          ADD INDEX \`idx_jersey_number\` (\`jersey_number\`)`,
  },
  {
    name: 'Add idx_user_status index to tu_match_attendance table',
    sql: `ALTER TABLE \`tu_match_attendance\`
          ADD INDEX \`idx_user_status\` (\`user_id\`, \`status\`)`,
  },
  {
    name: 'Add openid column to tu_sys_user table (WeChat mp login)',
    sql: `ALTER TABLE \`tu_sys_user\`
          ADD COLUMN \`openid\` VARCHAR(64) DEFAULT NULL COMMENT 'WeChat openid (mp login)'
          AFTER \`password_hash\`,
          ADD UNIQUE KEY \`uk_openid\` (\`openid\`)`,
  },
  {
    name: 'Create tu_club_branch table (校友分舵表)',
    sql: `CREATE TABLE IF NOT EXISTS \`tu_club_branch\` (
            \`id\`          INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Branch ID',
            \`name\`        VARCHAR(50) NOT NULL COMMENT 'Branch name e.g. 宁波分舵',
            \`city\`        VARCHAR(50) NOT NULL COMMENT 'City e.g. 宁波',
            \`code\`        VARCHAR(50) NOT NULL COMMENT 'Unique code e.g. ningbo',
            \`logo_url\`    VARCHAR(500) NOT NULL DEFAULT '' COMMENT 'Custom branch logo',
            \`description\` VARCHAR(255) NULL COMMENT 'Branch slogan / description',
            \`is_active\`   TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT '1=active, 0=disabled',
            \`created_at\`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Created time',
            \`updated_at\`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Updated time',
            PRIMARY KEY (\`id\`),
            UNIQUE KEY \`uk_branch_code\` (\`code\`)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
            COMMENT='Alumni club branch / chapter (校友分舵)'`,
  },
  {
    name: 'Seed initial branches (宁波/义乌/杭州/广州/川渝)',
    sql: `INSERT INTO \`tu_club_branch\` (\`id\`, \`name\`, \`city\`, \`code\`, \`description\`, \`is_active\`)
          VALUES
            (1, '宁波分舵', '宁波', 'ningbo', '宁波校友足球分舵（大本营）', 1),
            (2, '义乌分舵', '义乌', 'yiwu', '义乌校友足球分舵', 1),
            (3, '杭州分舵', '杭州', 'hangzhou', '杭州校友足球分舵', 1),
            (4, '广州分舵', '广州', 'guangzhou', '广州校友足球分舵', 1),
            (5, '川渝分舵', '川渝', 'chuanyu', '川渝校友足球分舵', 1)
          ON DUPLICATE KEY UPDATE
            \`name\` = VALUES(\`name\`),
            \`city\` = VALUES(\`city\`),
            \`description\` = VALUES(\`description\`)`,
  },
  {
    name: 'Add branch_id column to tu_sys_user table',
    sql: `ALTER TABLE \`tu_sys_user\`
          ADD COLUMN \`branch_id\` INT UNSIGNED NULL DEFAULT 1 COMMENT 'Affiliated branch ID (常驻分舵)'
          AFTER \`role\`,
          ADD INDEX \`idx_user_branch\` (\`branch_id\`)`,
  },
  {
    name: 'Backfill historical users to default branch (Ningbo)',
    sql: `UPDATE \`tu_sys_user\` SET \`branch_id\` = 1 WHERE \`branch_id\` IS NULL`,
  },
  {
    name: 'Add branch_id column to tu_match_info table',
    sql: `ALTER TABLE \`tu_match_info\`
          ADD COLUMN \`branch_id\` INT UNSIGNED NULL DEFAULT 1 COMMENT 'Host branch ID (举办分舵)'
          AFTER \`type\`,
          ADD INDEX \`idx_match_branch\` (\`branch_id\`)`,
  },
  {
    name: 'Backfill historical matches to default branch (Ningbo)',
    sql: `UPDATE \`tu_match_info\` SET \`branch_id\` = 1 WHERE \`branch_id\` IS NULL`,
  },
];

async function renameLegacyTables() {
  for (const [oldName, newName] of LEGACY_TABLE_RENAMES) {
    const [rows] = await pool.query(
      `SELECT TABLE_NAME AS tableName
       FROM information_schema.TABLES
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (?, ?)`,
      [oldName, newName]
    );
    const existing = new Set(rows.map((r) => r.tableName));
    if (existing.has(oldName) && !existing.has(newName)) {
      console.log(`[migrate] Renaming legacy table: ${oldName} -> ${newName}`);
      await pool.query(`RENAME TABLE \`${oldName}\` TO \`${newName}\``);
      console.log(`[migrate]   ✓ Renamed\n`);
    } else if (existing.has(oldName) && existing.has(newName)) {
      console.log(`[migrate]   ⚠ Both ${oldName} and ${newName} exist (skipped rename)\n`);
    }
  }
}

async function runMigrations() {
  if (process.env.NODE_ENV === 'test') return;

  console.log('[migrate] Starting database migration...\n');

  await renameLegacyTables();

  for (const m of migrations) {
    try {
      console.log(`[migrate] Running: ${m.name}`);
      await pool.query(m.sql);
      console.log(`[migrate]   ✓ Done\n`);
    } catch (err) {
      // If column/table already exists, treat as idempotent
      if (err.code === 'ER_DUP_FIELDNAME' || err.code === 'ER_TABLE_EXISTS_ERROR' || err.code === 'ER_DUP_KEYNAME') {
        console.log(`[migrate]   ⚠ Already applied (skipped)\n`);
      } else {
        console.error(`[migrate]   ✗ FAILED: ${err.message}\n`);
        if (require.main === module) {
          process.exit(1);
        } else {
          throw err;
        }
      }
    }
  }

  console.log('[migrate] All migrations complete.');
  if (require.main === module) {
    process.exit(0);
  }
}

if (require.main === module) {
  runMigrations();
}

module.exports = runMigrations;
module.exports.LEGACY_TABLE_RENAMES = LEGACY_TABLE_RENAMES;
