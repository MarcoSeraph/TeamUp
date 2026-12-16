/**
 * Stats action — Match statistics recording & leaderboard queries.
 * Prefix: /api/stats
 *
 * Endpoints:
 *   POST /api/stats/match/:id    — Record/update goals & assists for a match
 *   GET  /api/stats/match/:id    — Get player stats for a specific match
 *   GET  /api/stats/leaderboards — Get leaderboard rankings (goals, assists, attendance)
 */
const Router = require('koa-router');
const pool = require('../db/pool');
const { success, fail } = require('../util/response');

const router = new Router({ prefix: '/api/stats' });

/**
 * Middleware: require admin or editor role.
 */
async function requireAdminOrEditor(ctx, next) {
  const userId = ctx.state.user.id;
  const [rows] = await pool.query('SELECT role FROM `tu_sys_user` WHERE id = ?', [userId]);
  if (rows.length === 0) return fail(ctx, '用户不存在', 404);
  const role = rows[0].role;
  if (role !== 'admin' && role !== 'editor') {
    return fail(ctx, '权限不足，仅队长或记录员可操作', 403);
  }
  ctx.state.user.role = role;
  return next();
}

/**
 * POST /api/stats/match/:id
 * Body: { stats: [{ user_id, goals, assists }, ...] }
 * Requires admin or editor.
 * Uses INSERT ... ON DUPLICATE KEY UPDATE for idempotent upserts.
 */
router.post('/match/:id', requireAdminOrEditor, async (ctx) => {
  const matchId = parseInt(ctx.params.id, 10);
  const { stats } = ctx.request.body || {};

  if (!Array.isArray(stats) || stats.length === 0) {
    return fail(ctx, '请提供球员统计数据', 400);
  }

  // Verify match exists
  const [matchRows] = await pool.query('SELECT id FROM `tu_match_info` WHERE id = ?', [matchId]);
  if (matchRows.length === 0) {
    return fail(ctx, '比赛不存在', 404);
  }

  // Batch upsert using INSERT ... ON DUPLICATE KEY UPDATE
  const values = [];
  const placeholders = [];

  for (const s of stats) {
    const userId = parseInt(s.user_id, 10);
    const goals = Math.max(0, parseInt(s.goals, 10) || 0);
    const assists = Math.max(0, parseInt(s.assists, 10) || 0);

    if (!userId) continue;

    placeholders.push('(?, ?, ?, ?)');
    values.push(matchId, userId, goals, assists);
  }

  if (placeholders.length === 0) {
    return fail(ctx, '没有有效的统计数据', 400);
  }

  await pool.query(
    `INSERT INTO tu_match_player_stats (match_id, user_id, goals, assists)
     VALUES ${placeholders.join(', ')}
     ON DUPLICATE KEY UPDATE
       goals = VALUES(goals),
       assists = VALUES(assists)`,
    values
  );

  success(ctx, null, '统计数据保存成功');
});

/**
 * GET /api/stats/match/:id
 * Returns player stats for a specific match, joined with user info.
 */
router.get('/match/:id', async (ctx) => {
  const matchId = parseInt(ctx.params.id, 10);

  const [rows] = await pool.query(
    `SELECT
       mps.user_id,
       u.nickname,
       u.avatar_url,
       u.position,
       mps.goals,
       mps.assists
     FROM tu_match_player_stats mps
     LEFT JOIN \`tu_sys_user\` u ON mps.user_id = u.id
     WHERE mps.match_id = ?
     ORDER BY mps.goals DESC, mps.assists DESC`,
    [matchId]
  );

  success(ctx, rows);
});

/**
 * GET /api/stats/leaderboards
 * Query params: type (friendly|league|cup, optional — omit for all)
 *
 * Returns three leaderboards:
 *  - goals:      Top scorers (Golden Boot 金靴)
 *  - assists:    Top assists (Assist King 助攻王)
 *  - attendance: Top attendance rate (Iron Man 第一出勤)
 */
router.get('/leaderboards', async (ctx) => {
  const matchType = ctx.query.type; // optional filter
  const validTypes = ['friendly', 'league', 'cup'];
  const typeFilter = validTypes.includes(matchType) ? matchType : null;

  // Build type condition for match joins
  const typeCondition = typeFilter
    ? 'AND m.type = ?'
    : '';
  const typeParams = typeFilter ? [typeFilter] : [];

  // 1. Golden Boot — top goal scorers
  const [goalRows] = await pool.query(
    `SELECT
       u.id AS user_id, u.nickname, u.avatar_url, u.position,
       SUM(mps.goals) AS total_goals
     FROM tu_match_player_stats mps
     INNER JOIN \`tu_match_info\` m ON mps.match_id = m.id ${typeCondition}
     INNER JOIN \`tu_sys_user\` u ON mps.user_id = u.id
     GROUP BY mps.user_id
     HAVING total_goals > 0
     ORDER BY total_goals DESC
     LIMIT 50`,
    [...typeParams]
  );

  // 2. Assist King — top assist providers
  const [assistRows] = await pool.query(
    `SELECT
       u.id AS user_id, u.nickname, u.avatar_url, u.position,
       SUM(mps.assists) AS total_assists
     FROM tu_match_player_stats mps
     INNER JOIN \`tu_match_info\` m ON mps.match_id = m.id ${typeCondition}
     INNER JOIN \`tu_sys_user\` u ON mps.user_id = u.id
     GROUP BY mps.user_id
     HAVING total_assists > 0
     ORDER BY total_assists DESC
     LIMIT 50`,
    [...typeParams]
  );

  // 3. Attendance — confirmed attendance count per player
  //    Total matches = all closed/completed matches (optionally filtered by type)
  const [totalMatchRows] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM \`tu_match_info\` m
     WHERE m.status IN ('closed','full') ${typeCondition}`,
    [...typeParams]
  );
  const totalMatches = totalMatchRows[0].total || 1; // avoid div-by-zero

  const [attendanceRows] = await pool.query(
    `SELECT
       u.id AS user_id, u.nickname, u.avatar_url, u.position,
       COUNT(a.id) AS attended,
       ROUND(COUNT(a.id) / ? * 100, 1) AS attendance_rate
     FROM tu_match_attendance a
     INNER JOIN \`tu_match_info\` m ON a.match_id = m.id ${typeCondition}
     INNER JOIN \`tu_sys_user\` u ON a.user_id = u.id
     WHERE a.status = 'confirmed'
     GROUP BY a.user_id
     ORDER BY attended DESC, attendance_rate DESC
     LIMIT 50`,
    [totalMatches, ...typeParams]
  );

  success(ctx, {
    goals: goalRows,
    assists: assistRows,
    attendance: attendanceRows,
    total_matches: totalMatches,
  });
});

/**
 * GET /api/stats/player/:id/details
 * Returns per-match goal and assist records for a specific player.
 * Only includes matches where the player scored or assisted.
 */
router.get('/player/:id/details', async (ctx) => {
  const userId = parseInt(ctx.params.id, 10);

  if (!userId) {
    return fail(ctx, '无效的球员ID', 400);
  }

  const [rows] = await pool.query(
    `SELECT
       mps.match_id,
       m.title,
       m.match_date,
       m.type,
       mps.goals,
       mps.assists
     FROM tu_match_player_stats mps
     INNER JOIN \`tu_match_info\` m ON mps.match_id = m.id
     WHERE mps.user_id = ? AND (mps.goals > 0 OR mps.assists > 0)
     ORDER BY m.match_date DESC`,
    [userId]
  );

  success(ctx, rows);
});

/**
 * GET /api/stats/player/:id/summary
 * Returns total goals, assists and matches played for a specific player.
 */
router.get('/player/:id/summary', async (ctx) => {
  const userId = parseInt(ctx.params.id, 10);

  if (!userId) {
    return fail(ctx, '无效的球员ID', 400);
  }

  const [rows] = await pool.query(
    `SELECT
       COALESCE(SUM(mps.goals), 0) AS total_goals,
       COALESCE(SUM(mps.assists), 0) AS total_assists,
       COUNT(*) AS matches_recorded
     FROM tu_match_player_stats mps
     WHERE mps.user_id = ?`,
    [userId]
  );

  const [attendanceRows] = await pool.query(
    `SELECT COUNT(*) AS total_played
     FROM tu_match_attendance
     WHERE user_id = ? AND status = 'confirmed'`,
    [userId]
  );

  success(ctx, {
    total_goals: Number(rows[0].total_goals),
    total_assists: Number(rows[0].total_assists),
    matches_recorded: rows[0].matches_recorded,
    total_played: attendanceRows[0].total_played,
  });
});

module.exports = router;
