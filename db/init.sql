-- ============================================================
-- TeamUp - Amateur Football Club MIS
-- Database Initialization Script
-- ============================================================

CREATE DATABASE IF NOT EXISTS teamup DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE teamup;

-- ----------------------------------------------------------
-- User table (用户表)
-- ----------------------------------------------------------
CREATE TABLE `user` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'User ID',
  `username` VARCHAR(50) NOT NULL COMMENT 'Login username',
  `password_hash` VARCHAR(255) NOT NULL COMMENT 'Bcrypt hashed password',
  `nickname` VARCHAR(50) NOT NULL DEFAULT '' COMMENT 'Display name on the pitch',
  `phone` VARCHAR(20) NOT NULL DEFAULT '' COMMENT 'Mobile phone number',
  `avatar_url` VARCHAR(500) NOT NULL DEFAULT '' COMMENT 'Avatar image URL',
  `position` ENUM('GK','CB','LB','RB','CDM','CM','CAM','LW','RW','ST') DEFAULT NULL COMMENT 'Preferred playing position',
  `jersey_number` INT UNSIGNED DEFAULT NULL COMMENT 'Permanent jersey number',
  `age` INT UNSIGNED DEFAULT NULL COMMENT 'Player age (年龄)',
  `height` INT UNSIGNED DEFAULT NULL COMMENT 'Height in cm',
  `weight` DECIMAL(5,2) DEFAULT NULL COMMENT 'Weight in kg',
  `shirt_size` VARCHAR(10) DEFAULT NULL COMMENT 'Shirt size',
  `role` ENUM('admin','captain','editor','member','pending') NOT NULL DEFAULT 'pending' COMMENT 'System role: admin=owner, captain=lineup manager, editor=recorder, member=player, pending=needs approval',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Created time',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Updated time',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_username` (`username`),
  KEY `idx_jersey_number` (`jersey_number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='User / Player information';

-- ----------------------------------------------------------
-- Match table (比赛/活动表)
-- ----------------------------------------------------------
CREATE TABLE `match` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Match ID',
  `title` VARCHAR(100) NOT NULL COMMENT 'Match title',
  `match_date` DATETIME NOT NULL COMMENT 'Match date and time',
  `location` VARCHAR(200) NOT NULL DEFAULT '' COMMENT 'Venue / pitch location',
  `max_players` INT UNSIGNED NOT NULL DEFAULT 22 COMMENT 'Maximum confirmed players (configurable)',
  `cost_per_person` DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT 'Cost per person',
  `description` TEXT COMMENT 'Match description / notes',
  `status` ENUM('open','full','closed','cancelled') NOT NULL DEFAULT 'open' COMMENT 'Match status',
  `creator_id` INT UNSIGNED NOT NULL COMMENT 'Creator user ID',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Created time',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Updated time',
  PRIMARY KEY (`id`),
  KEY `idx_creator` (`creator_id`),
  KEY `idx_match_date` (`match_date`),
  KEY `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Match / Activity';

-- ----------------------------------------------------------
-- Attendance table (接龙/候补表)
-- ----------------------------------------------------------
CREATE TABLE `attendance` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Record ID',
  `match_id` INT UNSIGNED NOT NULL COMMENT 'Match ID',
  `user_id` INT UNSIGNED NOT NULL COMMENT 'User ID',
  `status` ENUM('confirmed','waiting','cancelled') NOT NULL DEFAULT 'confirmed' COMMENT 'Signup status',
  `queue_order` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Waitlist order (0 = confirmed, 1+ = waiting position)',
  `signed_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Signed up time',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_match_user` (`match_id`, `user_id`),
  KEY `idx_match_status` (`match_id`, `status`),
  KEY `idx_user` (`user_id`),
  KEY `idx_user_status` (`user_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Match attendance / waitlist';

-- ----------------------------------------------------------
-- Finance table (队费账本)
-- ----------------------------------------------------------
CREATE TABLE `finance` (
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

-- ----------------------------------------------------------
-- Lineup table (阵容表)
-- ----------------------------------------------------------
CREATE TABLE `lineup` (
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
-- Lineup Player table (阵容球员位置表)
-- ----------------------------------------------------------
CREATE TABLE `lineup_player` (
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
