/**
 * Attendance action — signup, cancel, and list attendance for matches.
 * Implements the waitlist promotion logic:
 *   - If confirmed count < max_players → status = 'confirmed'
 *   - If confirmed count >= max_players → status = 'waiting' with queue_order
 *   - On cancel of a confirmed slot → first waitlisted user is promoted
 *
 * Prefix: /api/attendance
 */
const Router = require('koa-router');
const pool = require('../db/pool');
const { success, fail } = require('../util/response');

const router = new Router({ prefix: '/api/attendance' });

/**
 * POST /api/attendance/signup
 * Body: { match_id }
 */
router.post('/signup', async (ctx) => {
  const { match_id, guests_count = 0 } = ctx.request.body || {};
  const userId = ctx.state.user.id;

  if (!match_id) {
    return fail(ctx, 'match_id is required', 400);
  }

  // Verify match exists and is open for signups
  const [matchRows] = await pool.query(
    'SELECT id, max_players, status FROM `tu_match_info` WHERE id = ?',
    [match_id]
  );

  if (matchRows.length === 0) {
    return fail(ctx, 'Match not found', 404);
  }

  const match = matchRows[0];

  if (match.status === 'closed' || match.status === 'cancelled') {
    return fail(ctx, `Cannot sign up for a ${match.status} match`, 400);
  }

  // Check if user has an existing record (including cancelled)
  const [existingRows] = await pool.query(
    `SELECT id, status FROM tu_match_attendance
     WHERE match_id = ? AND user_id = ?`,
    [match_id, userId]
  );

  if (existingRows.length > 0 && existingRows[0].status !== 'cancelled') {
    return fail(ctx, 'You have already signed up for this match', 409);
  }

  // Count currently confirmed attendees
  const [countRows] = await pool.query(
    `SELECT COALESCE(SUM(1 + guests_count), 0) AS confirmed_count FROM tu_match_attendance
     WHERE match_id = ? AND status = 'confirmed'`,
    [match_id]
  );

  const confirmedCount = Number(countRows[0].confirmed_count);
  let insertStatus;
  let queueOrder = 0;

  if (confirmedCount + 1 + guests_count <= match.max_players) {
    // Slot available — confirm directly
    insertStatus = 'confirmed';
    queueOrder = 0;
  } else {
    // No slot — add to waitlist
    insertStatus = 'waiting';

    // Get the current max queue_order for waiting users in this match
    const [maxOrderRows] = await pool.query(
      `SELECT COALESCE(MAX(queue_order), 0) AS max_order FROM tu_match_attendance
       WHERE match_id = ? AND status = 'waiting'`,
      [match_id]
    );

    queueOrder = maxOrderRows[0].max_order + 1;
  }

  // Insert or update attendance record (handle potential UNIQUE constraint race condition)
  try {
    let recordId;
    if (existingRows.length > 0) {
      recordId = existingRows[0].id;
      await pool.query(
        `UPDATE tu_match_attendance SET status = ?, queue_order = ?, guests_count = ?, signed_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [insertStatus, queueOrder, guests_count, recordId]
      );
    } else {
      const [result] = await pool.query(
        `INSERT INTO tu_match_attendance (match_id, user_id, status, queue_order, guests_count)
         VALUES (?, ?, ?, ?, ?)`,
        [match_id, userId, insertStatus, queueOrder, guests_count]
      );
      recordId = result.insertId;
    }

    // If this confirmation fills the match, update match status to 'full'
    if (insertStatus === 'confirmed') {
      const [newCountRows] = await pool.query(
        `SELECT COALESCE(SUM(1 + guests_count), 0) AS confirmed_count FROM tu_match_attendance
         WHERE match_id = ? AND status = 'confirmed'`,
        [match_id]
      );

      if (Number(newCountRows[0].confirmed_count) >= match.max_players) {
        await pool.query(
          "UPDATE `tu_match_info` SET status = 'full' WHERE id = ? AND status = 'open'",
          [match_id]
        );
      }
    }

    success(ctx, {
      id: recordId,
      match_id,
      status: insertStatus,
      queue_order: queueOrder,
    }, insertStatus === 'confirmed' ? 'Signup confirmed' : `Added to waitlist at position ${queueOrder}`);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return fail(ctx, 'You have already signed up for this match', 409);
    }
    throw err;
  }
});

/**
 * POST /api/attendance/cancel
 * Body: { match_id }
 */
router.post('/cancel', async (ctx) => {
  const { match_id } = ctx.request.body || {};
  const userId = ctx.state.user.id;

  if (!match_id) {
    return fail(ctx, 'match_id is required', 400);
  }

  // Get the user's active attendance record
  const [attendanceRows] = await pool.query(
    `SELECT id, status, queue_order FROM tu_match_attendance
     WHERE match_id = ? AND user_id = ? AND status != 'cancelled'`,
    [match_id, userId]
  );

  if (attendanceRows.length === 0) {
    return fail(ctx, 'No active signup found for this match', 404);
  }

  const record = attendanceRows[0];
  const wasPreviouslyConfirmed = record.status === 'confirmed';

  // Cancel the record
  await pool.query(
    "UPDATE tu_match_attendance SET status = 'cancelled', queue_order = 0 WHERE id = ?",
    [record.id]
  );

  // If the cancelled record was 'confirmed', promote the first waiting user
  if (wasPreviouslyConfirmed) {
    const [waitingRows] = await pool.query(
      `SELECT id FROM tu_match_attendance
       WHERE match_id = ? AND status = 'waiting'
       ORDER BY queue_order ASC
       LIMIT 1`,
      [match_id]
    );

    if (waitingRows.length > 0) {
      await pool.query(
        "UPDATE tu_match_attendance SET status = 'confirmed', queue_order = 0 WHERE id = ?",
        [waitingRows[0].id]
      );
    }

    // Recheck match status — if it was 'full', set back to 'open'
    // (unless another waiter was promoted and it's still full)
    const [confirmedCount] = await pool.query(
      `SELECT COALESCE(SUM(1 + guests_count), 0) AS cnt FROM tu_match_attendance
       WHERE match_id = ? AND status = 'confirmed'`,
      [match_id]
    );

    const [matchRows] = await pool.query(
      'SELECT max_players, status FROM `tu_match_info` WHERE id = ?',
      [match_id]
    );

    if (matchRows.length > 0) {
      const matchInfo = matchRows[0];
      if (matchInfo.status === 'full' && Number(confirmedCount[0].cnt) < matchInfo.max_players) {
        await pool.query(
          "UPDATE `tu_match_info` SET status = 'open' WHERE id = ?",
          [match_id]
        );
      }
    }
  }

  success(ctx, null, 'Signup cancelled successfully');
});

/**
 * GET /api/attendance/:matchId
 * Returns all attendance records for a match, grouped by status.
 * - Confirmed: ordered by signed_at ASC
 * - Waiting: ordered by queue_order ASC
 * - Cancelled: ordered by signed_at DESC
 */
router.get('/:matchId', async (ctx) => {
  const { matchId } = ctx.params;

  // Confirmed players — ordered by signup time
  const [confirmed] = await pool.query(
    `SELECT a.id, a.user_id, a.status, a.queue_order, a.signed_at, a.guests_count,
            u.username, u.nickname, u.avatar_url, u.position
     FROM tu_match_attendance a
     LEFT JOIN \`tu_sys_user\` u ON a.user_id = u.id
     WHERE a.match_id = ? AND a.status = 'confirmed'
     ORDER BY a.signed_at ASC`,
    [matchId]
  );

  // Waiting list — ordered by queue position
  const [waiting] = await pool.query(
    `SELECT a.id, a.user_id, a.status, a.queue_order, a.signed_at, a.guests_count,
            u.username, u.nickname, u.avatar_url, u.position
     FROM tu_match_attendance a
     LEFT JOIN \`tu_sys_user\` u ON a.user_id = u.id
     WHERE a.match_id = ? AND a.status = 'waiting'
     ORDER BY a.queue_order ASC`,
    [matchId]
  );

  // Cancelled — ordered by most recent first
  const [cancelled] = await pool.query(
    `SELECT a.id, a.user_id, a.status, a.queue_order, a.signed_at, a.guests_count,
            u.username, u.nickname, u.avatar_url, u.position
     FROM tu_match_attendance a
     LEFT JOIN \`tu_sys_user\` u ON a.user_id = u.id
     WHERE a.match_id = ? AND a.status = 'cancelled'
     ORDER BY a.signed_at DESC`,
    [matchId]
  );

  success(ctx, {
    confirmed,
    waiting,
    cancelled,
  });
});

module.exports = router;
