-- ============================================================
-- TeamUp - Amateur Football Club MIS
-- Database Initialization Script (tu_<domain>_<entity>)
-- ============================================================

CREATE DATABASE IF NOT EXISTS teamup DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE teamup;

-- ----------------------------------------------------------
-- 1. tu_sys_user (用户/球员表)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `tu_sys_user` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'User ID',
  `username` VARCHAR(50) NOT NULL COMMENT 'Login username',
  `password_hash` VARCHAR(255) NOT NULL COMMENT 'Bcrypt hashed password',
  `openid` VARCHAR(64) DEFAULT NULL COMMENT 'WeChat openid (mp login)',
  `nickname` VARCHAR(50) NOT NULL DEFAULT '' COMMENT 'Display name on the pitch',
  `phone` VARCHAR(20) NOT NULL DEFAULT '' COMMENT 'Mobile phone number',
  `avatar_url` VARCHAR(500) NOT NULL DEFAULT '' COMMENT 'Avatar image URL',
  `position` VARCHAR(255) DEFAULT NULL COMMENT 'Preferred playing positions, comma-separated e.g. GK,CB,CDM',
  `jersey_number` INT UNSIGNED DEFAULT NULL COMMENT 'Permanent jersey number',
  `height` INT UNSIGNED DEFAULT NULL COMMENT 'Height in cm',
  `weight` DECIMAL(5,2) DEFAULT NULL COMMENT 'Weight in kg',
  `shirt_size` VARCHAR(10) DEFAULT NULL COMMENT 'Shirt size',
  `age` INT UNSIGNED DEFAULT NULL COMMENT 'Player age (年龄)',
  `ability_tier` ENUM('A','B','C','D') NOT NULL DEFAULT 'C' COMMENT 'Player ability tier: A=core/key, B=excellent, C=regular, D=beginner',
  `role` ENUM('admin','captain','editor','member','pending') NOT NULL DEFAULT 'pending' COMMENT 'System role: admin=owner, captain=lineup manager, editor=recorder, member=player, pending=needs approval',
  `branch_id` INT UNSIGNED NULL DEFAULT 1 COMMENT 'Affiliated branch ID (常驻分舵)',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Created time',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Updated time',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_username` (`username`),
  UNIQUE KEY `uk_openid` (`openid`),
  KEY `idx_jersey_number` (`jersey_number`),
  KEY `idx_user_branch` (`branch_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='User / Player information';

-- ----------------------------------------------------------
-- 2. tu_club_branch (校友分舵表)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `tu_club_branch` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Branch ID',
  `name` VARCHAR(50) NOT NULL COMMENT 'Branch name e.g. 宁波分舵',
  `city` VARCHAR(50) NOT NULL COMMENT 'City e.g. 宁波',
  `code` VARCHAR(50) NOT NULL COMMENT 'Unique code e.g. ningbo',
  `logo_url` VARCHAR(500) NOT NULL DEFAULT '' COMMENT 'Custom branch logo',
  `description` VARCHAR(255) NULL COMMENT 'Branch slogan / description',
  `is_active` TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT '1=active, 0=disabled',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Created time',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Updated time',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_branch_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Alumni club branch / chapter (校友分舵)';

INSERT INTO `tu_club_branch` (`id`, `name`, `city`, `code`, `description`, `is_active`)
VALUES
  (1, '宁波分舵', '宁波', 'ningbo', '宁波校友足球分舵（大本营）', 1),
  (2, '义乌分舵', '义乌', 'yiwu', '义乌校友足球分舵', 1),
  (3, '杭州分舵', '杭州', 'hangzhou', '杭州校友足球分舵', 1),
  (4, '广州分舵', '广州', 'guangzhou', '广州校友足球分舵', 1),
  (5, '川渝分舵', '川渝', 'chuanyu', '川渝校友足球分舵', 1)
ON DUPLICATE KEY UPDATE
  `name` = VALUES(`name`),
  `city` = VALUES(`city`),
  `description` = VALUES(`description`);

-- ----------------------------------------------------------
-- 3. tu_match_info (比赛/活动主表)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `tu_match_info` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Match ID',
  `title` VARCHAR(100) NOT NULL COMMENT 'Match title',
  `match_date` DATETIME NOT NULL COMMENT 'Match date and time',
  `end_time` DATETIME NULL COMMENT 'Match end time',
  `location` VARCHAR(200) NOT NULL DEFAULT '' COMMENT 'Venue / pitch location',
  `max_players` INT UNSIGNED NOT NULL DEFAULT 22 COMMENT 'Maximum confirmed players (configurable)',
  `cost_per_person` DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT 'Cost per person',
  `description` TEXT COMMENT 'Match description / notes',
  `status` ENUM('open','full','closed','cancelled') NOT NULL DEFAULT 'open' COMMENT 'Match status',
  `type` ENUM('friendly','league','cup') NOT NULL DEFAULT 'friendly' COMMENT 'Match type: friendly / league / cup',
  `branch_id` INT UNSIGNED NULL DEFAULT 1 COMMENT 'Host branch ID (举办分舵)',
  `creator_id` INT UNSIGNED NOT NULL COMMENT 'Creator user ID',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Created time',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Updated time',
  PRIMARY KEY (`id`),
  KEY `idx_creator` (`creator_id`),
  KEY `idx_match_date` (`match_date`),
  KEY `idx_status` (`status`),
  KEY `idx_match_branch` (`branch_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Match / Activity';

-- ----------------------------------------------------------
-- 4. tu_match_attendance (比赛接龙/候补表)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `tu_match_attendance` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Record ID',
  `match_id` INT UNSIGNED NOT NULL COMMENT 'Match ID',
  `user_id` INT UNSIGNED NOT NULL COMMENT 'User ID',
  `status` ENUM('confirmed','waiting','cancelled') NOT NULL DEFAULT 'confirmed' COMMENT 'Signup status',
  `guests_count` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Number of non-member guests',
  `queue_order` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Waitlist order (0 = confirmed, 1+ = waiting position)',
  `signed_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Signed up time',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_match_user` (`match_id`, `user_id`),
  KEY `idx_match_status` (`match_id`, `status`),
  KEY `idx_user` (`user_id`),
  KEY `idx_user_status` (`user_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Match attendance / waitlist';

-- ----------------------------------------------------------
-- 5. tu_match_lineup (比赛战术阵容表)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `tu_match_lineup` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Lineup ID',
  `match_id` INT UNSIGNED NOT NULL COMMENT 'Match ID',
  `set_number` TINYINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Lineup set number (1-3 per match)',
  `formation` VARCHAR(10) NOT NULL DEFAULT '4-4-2' COMMENT 'Formation e.g. 4-4-2, 3-5-2',
  `team_size` TINYINT UNSIGNED NOT NULL DEFAULT 11 COMMENT '8 or 11 players',
  `status` ENUM('draft','published') NOT NULL DEFAULT 'draft' COMMENT 'Draft = editable, published = locked',
  `notes` TEXT NULL COMMENT 'Captains tactical notes',
  `created_by` INT UNSIGNED NOT NULL COMMENT 'Creator user ID',
  `published_at` DATETIME NULL COMMENT 'When published',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Created time',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Updated time',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_match_set` (`match_id`, `set_number`),
  KEY `idx_match` (`match_id`),
  KEY `idx_match_status` (`match_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Lineup versions for tactical board';

-- ----------------------------------------------------------
-- 6. tu_match_lineup_player (阵容球员站位表)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `tu_match_lineup_player` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Record ID',
  `lineup_id` INT UNSIGNED NOT NULL COMMENT 'Lineup ID',
  `user_id` INT UNSIGNED NOT NULL COMMENT 'Player user ID',
  `pos_x` DECIMAL(5,2) NOT NULL COMMENT 'X position 0-100%',
  `pos_y` DECIMAL(5,2) NOT NULL COMMENT 'Y position 0-100%',
  `position_label` VARCHAR(10) DEFAULT NULL COMMENT 'Position label e.g. GK, CB, ST',
  `jersey_number` INT UNSIGNED DEFAULT NULL COMMENT 'Jersey number snapshot',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Created time',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_lineup_user` (`lineup_id`, `user_id`),
  KEY `idx_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Player positions within a lineup';

-- ----------------------------------------------------------
-- 7. tu_match_player_stats (赛后球员单场数据表)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `tu_match_player_stats` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Record ID',
  `match_id` INT UNSIGNED NOT NULL COMMENT 'Match ID',
  `user_id` INT UNSIGNED NOT NULL COMMENT 'Player ID',
  `goals` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Goals scored',
  `assists` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Assists',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Created time',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Updated time',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_match_user` (`match_id`, `user_id`),
  KEY `idx_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Per-match player statistics (goals, assists)';

-- ----------------------------------------------------------
-- 8. tu_fin_record (队费收支流水表)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS `tu_fin_record` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Record ID',
  `match_id` INT UNSIGNED DEFAULT NULL COMMENT 'Related match ID (nullable for non-match expenses)',
  `type` ENUM('income','expense') NOT NULL COMMENT 'Transaction type',
  `amount` DECIMAL(10,2) NOT NULL COMMENT 'Amount',
  `description` VARCHAR(200) NOT NULL DEFAULT '' COMMENT 'Transaction description',
  `operator_id` INT UNSIGNED NOT NULL COMMENT 'Operator user ID',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Created time',
  PRIMARY KEY (`id`),
  KEY `idx_match` (`match_id`),
  KEY `idx_operator` (`operator_id`),
  KEY `idx_type` (`type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Team finance ledger (队费账本)';
