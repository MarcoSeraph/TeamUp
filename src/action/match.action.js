/**
 * Match action — CRUD operations for football matches / activities.
 * Prefix: /api/match
 */
const Router = require('koa-router');
const pool = require('../db/pool');
const { success, fail } = require('../util/response');

const router = new Router({ prefix: '/api/match' });

/**
 * GET /api/match/list
 * Query params: page (default 1), pageSize (default 10)
 * Returns paginated matches ordered by match_date DESC, with creator info.
 */
router.get('/list', async (ctx) => {
  const page = Math.max(parseInt(ctx.query.page, 10) || 1, 1);
  const pageSize = Math.min(Math.max(parseInt(ctx.query.pageSize, 10) || 10, 1), 100);
  const offset = (page - 1) * pageSize;
  const status = ctx.query.status;

  let countSql = 'SELECT COUNT(*) AS total FROM `match`';
  let querySql = `SELECT
       m.id, m.title, m.match_date, m.end_time, m.location, m.max_players,
       m.cost_per_person, m.description, m.status, m.type,
       m.creator_id, m.created_at, m.updated_at,
       u.username AS creator_username,
       u.nickname AS creator_nickname,
       (SELECT COUNT(*) FROM attendance WHERE match_id = m.id AND status = 'confirmed') AS confirmed_count,
       (SELECT COALESCE(SUM(guests_count), 0) FROM attendance WHERE match_id = m.id AND status = 'confirmed') AS guests_count
     FROM \`match\` m
     LEFT JOIN \`user\` u ON m.creator_id = u.id`;

  const values = [];
  const countValues = [];

  if (status) {
    const statusVal = status === 'completed' ? 'closed' : status;
    countSql += ' WHERE status = ?';
    querySql += ' WHERE m.status = ?';
    values.push(statusVal);
    countValues.push(statusVal);
  }

  querySql += ' ORDER BY m.match_date DESC LIMIT ? OFFSET ?';
  values.push(pageSize, offset);

  // Get total count
  const [countRows] = await pool.query(countSql, countValues);
  const total = countRows[0].total;

  // Get paginated matches with creator info
  const [rows] = await pool.query(querySql, values);

  const list = rows.map(row => ({
    ...row,
    guests_count: Number(row.guests_count || 0)
  }));

  success(ctx, {
    list,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  });
});

/**
 * GET /api/match/:id
 * Returns match detail with creator info and attendance counts.
 */
router.get('/:id', async (ctx) => {
  const { id } = ctx.params;

  // Get match with creator info
  const [matchRows] = await pool.query(
    `SELECT
       m.id, m.title, m.match_date, m.end_time, m.location, m.max_players,
       m.cost_per_person, m.description, m.status, m.type,
       m.creator_id, m.created_at, m.updated_at,
       u.username AS creator_username,
       u.nickname AS creator_nickname
     FROM \`match\` m
     LEFT JOIN \`user\` u ON m.creator_id = u.id
     WHERE m.id = ?`,
    [id]
  );

  if (matchRows.length === 0) {
    return fail(ctx, 'Match not found', 404);
  }

  const match = matchRows[0];

  // Get attendance counts by status
  const [attendanceCounts] = await pool.query(
    `SELECT
       status,
       COUNT(*) AS count,
       COALESCE(SUM(guests_count), 0) AS guests
     FROM attendance
     WHERE match_id = ?
     GROUP BY status`,
    [id]
  );

  // Build counts object
  const counts = { confirmed: 0, waiting: 0, cancelled: 0 };
  let guestsCount = 0;
  for (const row of attendanceCounts) {
    counts[row.status] = row.count;
    if (row.status === 'confirmed') {
      guestsCount = Number(row.guests);
    }
  }

  success(ctx, {
    ...match,
    attendance_counts: counts,
    guests_count: guestsCount,
  });
});

/**
 * POST /api/match/create
 * Body: { title, match_date, end_time?, location?, max_players?, cost_per_person?, description? }
 */
router.post('/create', async (ctx) => {
  const { title, match_date, end_time, location, max_players, cost_per_person, description, type } = ctx.request.body || {};

  if (!title || !match_date) {
    return fail(ctx, 'Title and match_date are required', 400);
  }

  // Validate match_date is a valid future date (warn but allow past for flexibility)
  const matchDate = new Date(match_date);
  if (isNaN(matchDate.getTime())) {
    return fail(ctx, 'Invalid match_date format', 400);
  }

  // Validate match type
  const validTypes = ['friendly', 'league', 'cup'];
  const matchType = validTypes.includes(type) ? type : 'friendly';

  const creatorId = ctx.state.user.id;

  // Verify role: only admin and editor can create matches
  const [userRows] = await pool.query('SELECT role FROM `user` WHERE id = ?', [creatorId]);
  if (userRows.length === 0 || userRows[0].role === 'member') {
    return fail(ctx, '无权限：只有管理员或数据记录员可以发起比赛', 403);
  }

  const [result] = await pool.query(
    `INSERT INTO \`match\` (title, match_date, end_time, location, max_players, cost_per_person, description, type, creator_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      title,
      match_date,
      end_time || null,
      location || '',
      max_players || 22,
      cost_per_person || 0,
      description || null,
      matchType,
      creatorId,
    ]
  );

  success(ctx, { id: result.insertId }, 'Match created successfully');
});

/**
 * PUT /api/match/:id
 * Body: { title?, match_date?, end_time?, location?, max_players?, cost_per_person?, description?, status? }
 * Only the creator can update their match.
 */
router.put('/:id', async (ctx) => {
  const { id } = ctx.params;
  const userId = ctx.state.user.id;

  // Check match exists and belongs to the current user
  const [matchRows] = await pool.query(
    'SELECT id, creator_id FROM `match` WHERE id = ?',
    [id]
  );

  if (matchRows.length === 0) {
    return fail(ctx, 'Match not found', 404);
  }

  if (matchRows[0].creator_id !== userId) {
    return fail(ctx, 'Only the match creator can update this match', 403);
  }

  const { title, match_date, end_time, location, max_players, cost_per_person, description, status, type } = ctx.request.body || {};

  // Build dynamic SET clause from provided fields
  const fields = [];
  const values = [];

  if (title !== undefined) { fields.push('title = ?'); values.push(title); }
  if (match_date !== undefined) { fields.push('match_date = ?'); values.push(match_date); }
  if (end_time !== undefined) { fields.push('end_time = ?'); values.push(end_time); }
  if (location !== undefined) { fields.push('location = ?'); values.push(location); }
  if (max_players !== undefined) { fields.push('max_players = ?'); values.push(max_players); }
  if (cost_per_person !== undefined) { fields.push('cost_per_person = ?'); values.push(cost_per_person); }
  if (description !== undefined) { fields.push('description = ?'); values.push(description); }
  if (status !== undefined) { fields.push('status = ?'); values.push(status); }
  if (type !== undefined) {
    const validTypes = ['friendly', 'league', 'cup'];
    if (validTypes.includes(type)) { fields.push('type = ?'); values.push(type); }
  }

  if (fields.length === 0) {
    return fail(ctx, 'No fields to update', 400);
  }

  values.push(id);

  await pool.query(
    `UPDATE \`match\` SET ${fields.join(', ')} WHERE id = ?`,
    values
  );

  success(ctx, null, 'Match updated successfully');
});

module.exports = router;
