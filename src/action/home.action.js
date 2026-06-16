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

  // 1. Get upcoming matches count (not cancelled, match date in the future)
  const [upcomingCountRows] = await pool.query(
    "SELECT COUNT(*) AS count FROM `match` WHERE match_date > NOW() AND status != 'cancelled'"
  );
  const upcomingCount = upcomingCountRows[0].count;

  // 2. Get user's signed-up matches count (confirmed or waiting, match date in the future)
  const [mySignupsRows] = await pool.query(
    `SELECT COUNT(*) AS count
     FROM attendance a
     JOIN \`match\` m ON a.match_id = m.id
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
     FROM attendance a
     JOIN \`match\` m ON a.match_id = m.id
     WHERE a.user_id = ?
       AND a.status = 'confirmed'
       AND (m.match_date <= NOW() OR m.status = 'closed')`,
    [userId]
  );
  const totalPlayed = totalPlayedRows[0].count;

  // 4. Get top 5 upcoming matches with creator info & confirmed attendee count
  const [upcomingMatches] = await pool.query(
    `SELECT
       m.id, m.title, m.match_date, m.location, m.max_players,
       m.cost_per_person, m.description, m.status, m.type,
       m.creator_id, m.created_at, m.updated_at,
       u.username AS creator_username,
       u.nickname AS creator_nickname,
       (SELECT COUNT(*) FROM attendance WHERE match_id = m.id AND status = 'confirmed') AS confirmed_count
     FROM \`match\` m
     LEFT JOIN \`user\` u ON m.creator_id = u.id
     WHERE m.match_date > NOW() AND m.status != 'cancelled'
     ORDER BY m.match_date ASC
     LIMIT 5`,
    []
  );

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
