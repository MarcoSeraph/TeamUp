/**
 * Database migration script — Club Management & Match Stats.
 *
 * Applies the following schema changes:
 * 1. ALTER `user.role` to include 'editor'.
 * 2. ALTER `match` to add `type` column (friendly/league/cup).
 * 3. CREATE `match_player_stats` table for per-match goals/assists.
 *
 * Usage: node src/db/migrate.js
 */
require('dotenv').config();
const pool = require('./pool');

const migrations = [
  {
    name: 'Add editor to user.role enum',
    sql: `ALTER TABLE \`user\`
          MODIFY COLUMN \`role\`
          ENUM('admin','captain','editor','member','pending')
          NOT NULL DEFAULT 'pending'
          COMMENT 'System role: admin=owner, captain=lineup manager, editor=recorder, member=player, pending=needs approval'`,
  },
  {
    name: 'Add type column to match table',
    sql: `ALTER TABLE \`match\`
          ADD COLUMN \`type\`
          ENUM('friendly','league','cup')
          NOT NULL DEFAULT 'friendly'
          COMMENT 'Match type: friendly / league / cup'`,
  },
  {
    name: 'Create match_player_stats table',
    sql: `CREATE TABLE IF NOT EXISTS \`match_player_stats\` (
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
    name: 'Add end_time to match table',
    sql: `ALTER TABLE \`match\`
          ADD COLUMN \`end_time\` DATETIME NULL COMMENT 'Match end time'
          AFTER \`match_date\``,
  },
  {
    name: 'Add pending role to user table',
    sql: `ALTER TABLE \`user\`
          MODIFY COLUMN \`role\`
          ENUM('admin','captain','editor','member','pending')
          NOT NULL DEFAULT 'pending'
          COMMENT 'System role: admin=owner, captain=lineup manager, editor=recorder, member=player, pending=needs approval'`,
  },
  {
    name: 'Add guests_count to attendance',
    sql: `ALTER TABLE \`attendance\`
          ADD COLUMN \`guests_count\` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Number of non-member guests'
          AFTER \`status\``,
  },
  {
    name: 'Add captain to user.role enum',
    sql: `ALTER TABLE \`user\`
          MODIFY COLUMN \`role\`
          ENUM('admin','captain','editor','member','pending')
          NOT NULL DEFAULT 'pending'
          COMMENT 'System role: admin=owner, captain=lineup manager, editor=recorder, member=player, pending=needs approval'`,
  },
  {
    name: 'Add jersey_number to user',
    sql: `ALTER TABLE \`user\`
          ADD COLUMN \`jersey_number\` INT UNSIGNED DEFAULT NULL COMMENT 'Permanent jersey number'
          AFTER \`position\``,
  },
  {
    name: 'Create lineup table',
    sql: `CREATE TABLE IF NOT EXISTS \`lineup\` (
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
    name: 'Add set_number to lineup table',
    sql: `ALTER TABLE \`lineup\`
          ADD COLUMN \`set_number\` TINYINT UNSIGNED NOT NULL DEFAULT 1
          COMMENT 'Lineup set number (1-3 per match)'
          AFTER \`match_id\``,
  },
  {
    name: 'Add unique key uk_match_set on lineup',
    sql: `ALTER TABLE \`lineup\`
          ADD UNIQUE KEY \`uk_match_set\` (\`match_id\`, \`set_number\`)`,
  },
  {
    name: 'Create lineup_player table',
    sql: `CREATE TABLE IF NOT EXISTS \`lineup_player\` (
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
    name: 'Modify user.position to VARCHAR(255) to support multiple positions',
    sql: `ALTER TABLE \`user\`
          MODIFY COLUMN \`position\` VARCHAR(255) DEFAULT NULL
          COMMENT 'Preferred playing positions, comma-separated e.g. GK,CB,CDM'`,
  },
  {
    name: 'Add ability_tier to user table',
    sql: `ALTER TABLE \`user\`
          ADD COLUMN \`ability_tier\` ENUM('A','B','C','D') NOT NULL DEFAULT 'C'
          COMMENT 'Player ability tier: A=core/key, B=excellent, C=regular, D=beginner'
          AFTER \`jersey_number\``,
  },
  {
    name: 'Add age column to user table',
    sql: `ALTER TABLE \`user\`
          ADD COLUMN \`age\` INT UNSIGNED DEFAULT NULL COMMENT 'Player age (年龄)'
          AFTER \`jersey_number\``,
  },
  {
    name: 'Add uniform and physical columns to user table',
    sql: `ALTER TABLE \`user\` 
          ADD COLUMN \`height\` INT UNSIGNED DEFAULT NULL COMMENT 'Height in cm' AFTER \`jersey_number\`,
          ADD COLUMN \`weight\` DECIMAL(5,2) DEFAULT NULL COMMENT 'Weight in kg' AFTER \`height\`,
          ADD COLUMN \`shirt_size\` VARCHAR(10) DEFAULT NULL COMMENT 'Shirt size' AFTER \`weight\`,
          ADD INDEX \`idx_jersey_number\` (\`jersey_number\`)`,
  },
  {
    name: 'Add idx_user_status index to attendance table',
    sql: `ALTER TABLE \`attendance\`
          ADD INDEX \`idx_user_status\` (\`user_id\`, \`status\`)`,
  },
  {
    name: 'Add openid column to user table (WeChat mp login)',
    sql: `ALTER TABLE \`user\`
          ADD COLUMN \`openid\` VARCHAR(64) DEFAULT NULL COMMENT 'WeChat openid (mp login)'
          AFTER \`password_hash\`,
          ADD UNIQUE KEY \`uk_openid\` (\`openid\`)`,
  },
];

async function runMigrations() {
  if (process.env.NODE_ENV === 'test') return;

  console.log('[migrate] Starting database migration...\n');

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
