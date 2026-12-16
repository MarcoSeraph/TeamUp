-- ============================================================
-- One-time migration: fix L/R position swapping
-- ============================================================
-- Formation presets originally had L/R coordinates swapped.
-- This migration mirrors all pos_x values (100 - pos_x) to
-- match the corrected preset data.
--
-- Run: mysql -u your_user -p teamup < db/migrate_flip_pos_x.sql
-- ============================================================

UPDATE tu_match_lineup_player SET pos_x = 100 - pos_x;
