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
  `role` ENUM('admin','member') NOT NULL DEFAULT 'member' COMMENT 'System role',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Created time',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Updated time',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_username` (`username`)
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
  KEY `idx_user` (`user_id`)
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
