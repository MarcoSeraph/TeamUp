-- ============================================================
-- One-time migration: WeChat Mini Program login support (wx-login)
-- ============================================================
-- Adds `openid` to the user table for wx.login (code2Session) based
-- authentication. NULL openid = user has not bound WeChat yet.
--
-- username / password_hash stay NOT NULL: accounts auto-created from
-- WeChat login use 'wx_<openid>' as placeholder username and a random
-- password hash (see src/action/auth.action.js wx-create branch).
--
-- This migration is also registered in src/db/migrate.js and runs
-- automatically on server startup (skipped when already applied).
--
-- Run manually: mysql -u your_user -p teamup < db/migrate_wx_login.sql
-- ============================================================

ALTER TABLE `tu_sys_user`
  ADD COLUMN `openid` VARCHAR(64) DEFAULT NULL COMMENT 'WeChat openid (mp login)' AFTER `password_hash`,
  ADD UNIQUE KEY `uk_openid` (`openid`);
