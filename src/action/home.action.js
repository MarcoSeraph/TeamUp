/**
 * Home action — handles dashboard statistics and upcoming matches.
 * Prefix: /api/home
 */
const Router = require('koa-router');
const pool = require('../db/pool');
const { success } = require('../util/response');

const router = new Router({ prefix: '/api/home' });

/**
 * GET /api/home
 * Returns summary metrics for the dashboard + top 5 upcoming matches.
 */
router.get('/', async (ctx) => {
  const userId = ctx.state.user.id;
  const branchId = ctx.query.branch_id ? parseInt(ctx.query.branch_id, 10) : null;

  // 1. Get upcoming matches count (not cancelled, match date in the future)
  let upcomingCountSql = "SELECT COUNT(*) AS count FROM `tu_match_info` WHERE match_date > NOW() AND status != 'cancelled'";
  const upcomingCountParams = [];
  if (branchId) {
    upcomingCountSql += ' AND branch_id = ?';
    upcomingCountParams.push(branchId);
  }
  const [upcomingCountRows] = await pool.query(upcomingCountSql, upcomingCountParams);
  const upcomingCount = upcomingCountRows[0].count;

  // 2. Get user's signed-up matches count (confirmed or waiting, match date in the future)
  const [mySignupsRows] = await pool.query(
    `SELECT COUNT(*) AS count
     FROM tu_match_attendance a
     JOIN \`tu_match_info\` m ON a.match_id = m.id
     WHERE a.user_id = ?
       AND a.status IN ('confirmed', 'waiting')
       AND m.match_date > NOW()
       AND m.status != 'cancelled'`,
    [userId]
  );
  const mySignups = mySignupsRows[0].count;

  // 3. Get total matches complete/played (user signed up as confirmed, and match in the past/completed)
  const [totalPlayedRows] = await pool.query(
    `SELECT COUNT(*) AS count
     FROM tu_match_attendance a
     JOIN \`tu_match_info\` m ON a.match_id = m.id
     WHERE a.user_id = ?
       AND a.status = 'confirmed'
       AND (m.match_date <= NOW() OR m.status = 'closed')`,
    [userId]
  );
  const totalPlayed = totalPlayedRows[0].count;

  // 4. Get top 5 upcoming matches with creator info & confirmed attendee count
  let upcomingSql = `SELECT
       m.id, m.title, m.match_date, m.location, m.max_players,
       m.cost_per_person, m.description, m.status, m.type, m.branch_id,
       m.creator_id, m.created_at, m.updated_at,
       b.name AS branch_name,
       u.username AS creator_username,
       u.nickname AS creator_nickname,
       (SELECT COUNT(*) FROM tu_match_attendance WHERE match_id = m.id AND status = 'confirmed') AS confirmed_count
     FROM \`tu_match_info\` m
     LEFT JOIN \`tu_club_branch\` b ON m.branch_id = b.id
     LEFT JOIN \`tu_sys_user\` u ON m.creator_id = u.id
     WHERE m.match_date > NOW() AND m.status != 'cancelled'`;
  const upcomingParams = [];
  if (branchId) {
    upcomingSql += ' AND m.branch_id = ?';
    upcomingParams.push(branchId);
  }
  upcomingSql += ' ORDER BY m.match_date ASC LIMIT 5';
  const [upcomingMatches] = await pool.query(upcomingSql, upcomingParams);

  success(ctx, {
    stats: {
      upcoming_count: upcomingCount,
      my_signups: mySignups,
      total_played: totalPlayed,
    },
    upcoming_matches: upcomingMatches,
  });
});

module.exports = router;
