/**
 * Uniform action — Player physical measurements & sizing statistics.
 * Prefix: /api/uniform
 *
 * Only admin / editor roles can access.
 */
const Router = require('koa-router');
const pool = require('../db/pool');
const { success, fail } = require('../util/response');

const router = new Router({ prefix: '/api/uniform' });

const VALID_SIZES = ['S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'];

/**
 * Middleware: require admin or editor role.
 */
async function requireAdminOrEditor(ctx, next) {
  const userId = ctx.state.user.id;
  const [rows] = await pool.query('SELECT role FROM `tu_sys_user` WHERE id = ?', [userId]);
  if (rows.length === 0) return fail(ctx, '用户不存在', 404);
  const role = rows[0].role;
  if (role !== 'admin' && role !== 'editor') {
    return fail(ctx, '权限不足，仅管理员或记录员可进行队服统计管理', 403);
  }
  ctx.state.user.role = role;
  return next();
}

/**
 * GET /api/uniform/list
 * Query params: page, limit, search?
 * Returns players, sizing, and most recent completed match date.
 */
router.get('/list', requireAdminOrEditor, async (ctx) => {
  const page = parseInt(ctx.query.page, 10) || 1;
  const limit = parseInt(ctx.query.limit, 10) || 10;
  const offset = (page - 1) * limit;
  const search = ctx.query.search ? `%${ctx.query.search.trim()}%` : null;

  try {
    let listQuery = `
      SELECT 
        u.id, 
        u.username, 
        u.nickname, 
        u.jersey_number, 
        u.height, 
        u.weight, 
        u.shirt_size,
        (
          SELECT MAX(m.match_date)
          FROM tu_match_attendance a
          JOIN \`tu_match_info\` m ON a.match_id = m.id
          WHERE a.user_id = u.id AND a.status = 'confirmed' AND m.status = 'closed'
        ) AS last_match_date
      FROM \`tu_sys_user\` u
    `;

    let countQuery = `SELECT COUNT(*) AS total FROM \`tu_sys_user\` u`;
    const params = [];
    const countParams = [];

    if (search) {
      const searchSql = ' WHERE u.username LIKE ? OR u.nickname LIKE ?';
      listQuery += searchSql;
      countQuery += searchSql;
      params.push(search, search);
      countParams.push(search, search);
    }

    listQuery += ' ORDER BY u.jersey_number ASC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const [listRows] = await pool.query(listQuery, params);
    const [countRows] = await pool.query(countQuery, countParams);

    // Query stats summary for the entire user database
    const [statsRows] = await pool.query(`
      SELECT 
        ROUND(AVG(height), 1) AS avg_height,
        ROUND(AVG(weight), 1) AS avg_weight,
        COUNT(CASE WHEN shirt_size = 'S' THEN 1 END) AS count_S,
        COUNT(CASE WHEN shirt_size = 'M' THEN 1 END) AS count_M,
        COUNT(CASE WHEN shirt_size = 'L' THEN 1 END) AS count_L,
        COUNT(CASE WHEN shirt_size = 'XL' THEN 1 END) AS count_XL,
        COUNT(CASE WHEN shirt_size = 'XXL' THEN 1 END) AS count_XXL,
        COUNT(CASE WHEN shirt_size = '3XL' THEN 1 END) AS count_3XL,
        COUNT(CASE WHEN shirt_size = '4XL' THEN 1 END) AS count_4XL
      FROM \`tu_sys_user\`
    `);

    success(ctx, {
      list: listRows,
      total: countRows[0].total,
      stats: statsRows[0],
      page,
      limit
    });
  } catch (err) {
    console.error('[Uniform list error]', err);
    fail(ctx, '获取列表失败', 500);
  }
});

/**
 * PUT /api/uniform/:id
 * Body: { height, weight, shirt_size }
 * Updates a player's physical information.
 */
router.put('/:id', requireAdminOrEditor, async (ctx) => {
  const targetId = parseInt(ctx.params.id, 10);
  const { height, weight, shirt_size } = ctx.request.body || {};

  // Check target player exists
  const [target] = await pool.query('SELECT id FROM `tu_sys_user` WHERE id = ?', [targetId]);
  if (target.length === 0) {
    return fail(ctx, '球员不存在', 404);
  }

  // Validate height
  let playerHeight = null;
  if (height !== undefined && height !== null && height !== '') {
    playerHeight = parseInt(height, 10);
    if (isNaN(playerHeight) || playerHeight < 50 || playerHeight > 250) {
      return fail(ctx, '身高必须是介于 50 到 250 之间的数字', 400);
    }
  }

  // Validate weight
  let playerWeight = null;
  if (weight !== undefined && weight !== null && weight !== '') {
    playerWeight = parseFloat(weight);
    if (isNaN(playerWeight) || playerWeight < 20 || playerWeight > 200) {
      return fail(ctx, '体重必须是介于 20 到 200 之间的数字', 400);
    }
  }

  // Validate shirt size
  let playerSize = null;
  if (shirt_size !== undefined && shirt_size !== null && shirt_size !== '') {
    const cleanSize = shirt_size.toUpperCase().trim();
    if (!VALID_SIZES.includes(cleanSize)) {
      return fail(ctx, `无效的队服尺码，可选值: ${VALID_SIZES.join(', ')}`, 400);
    }
    playerSize = cleanSize;
  }

  const fields = [];
  const values = [];

  if (height !== undefined) {
    fields.push('height = ?');
    values.push(playerHeight);
  }
  if (weight !== undefined) {
    fields.push('weight = ?');
    values.push(playerWeight);
  }
  if (shirt_size !== undefined) {
    fields.push('shirt_size = ?');
    values.push(playerSize);
  }

  if (fields.length === 0) {
    return fail(ctx, '没有需要修改的数据', 400);
  }

  values.push(targetId);

  try {
    await pool.query(
      `UPDATE \`tu_sys_user\` SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
    success(ctx, null, '队服与体能数据更新成功');
  } catch (err) {
    console.error('[Uniform update error]', err);
    fail(ctx, '保存失败', 500);
  }
});

module.exports = router;
