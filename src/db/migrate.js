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
          ENUM('admin','editor','member')
          NOT NULL DEFAULT 'member'
          COMMENT 'System role: admin=captain/full, editor=data recorder, member=view-only'`,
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
          ENUM('admin','editor','member','pending')
          NOT NULL DEFAULT 'pending'
          COMMENT 'System role: admin=captain, editor=recorder, member=player, pending=needs approval'`,
  },
  {
    name: 'Add guests_count to attendance',
    sql: `ALTER TABLE \`attendance\`
          ADD COLUMN \`guests_count\` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Number of non-member guests'
          AFTER \`status\``,
  },
];

async function runMigrations() {
  console.log('[migrate] Starting database migration...\n');

  for (const m of migrations) {
    try {
      console.log(`[migrate] Running: ${m.name}`);
      await pool.query(m.sql);
      console.log(`[migrate]   ✓ Done\n`);
    } catch (err) {
      // If column/table already exists, treat as idempotent
      if (err.code === 'ER_DUP_FIELDNAME' || err.code === 'ER_TABLE_EXISTS_ERROR') {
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
