/**
 * Player action — Player management (CRUD, role delegation).
 * Prefix: /api/player
 *
 * Only admin / editor roles can add players.
 * Only admin can change roles.
 */
const Router = require('koa-router');
const bcrypt = require('bcryptjs');
const pool = require('../db/pool');
const { success, fail } = require('../util/response');

const router = new Router({ prefix: '/api/player' });

const SALT_ROUNDS = 10;
const DEFAULT_PASSWORD = '123456';
const VALID_ROLES = ['admin', 'captain', 'editor', 'member'];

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
 * Middleware: require admin role only.
 */
async function requireAdmin(ctx, next) {
  const userId = ctx.state.user.id;
  const [rows] = await pool.query('SELECT role FROM `tu_sys_user` WHERE id = ?', [userId]);
  if (rows.length === 0) return fail(ctx, '用户不存在', 404);
  if (rows[0].role !== 'admin') {
    return fail(ctx, '权限不足，仅队长可操作', 403);
  }
  ctx.state.user.role = rows[0].role;
  return next();
}

/**
 * GET /api/player/list
 * Returns all users (players) in the club.
 */
router.get('/list', async (ctx) => {
  const [rows] = await pool.query(
    `SELECT id, username, nickname, phone, avatar_url, position, jersey_number, age, ability_tier, role, created_at
     FROM \`tu_sys_user\`
     ORDER BY
       FIELD(role, 'admin', 'captain', 'editor', 'member', 'pending'),
       created_at ASC`
  );
  success(ctx, rows);
});

/**
 * POST /api/player/add
 * Body: { username, jersey_number?, phone?, position?, ability_tier? }
 * Requires admin or editor.
 * Creates a new player with the default password (123456).
 */
router.post('/add', requireAdminOrEditor, async (ctx) => {
  const { username, jersey_number, age, phone, position, ability_tier } = ctx.request.body || {};

  if (!username || username.length < 3 || username.length > 50) {
    return fail(ctx, '用户名必须在3-50个字符之间', 400);
  }

  // Validate age
  let playerAge = null;
  if (age !== undefined && age !== null && age !== '') {
    playerAge = parseInt(age, 10);
    if (isNaN(playerAge) || playerAge < 0 || playerAge > 120) {
      return fail(ctx, '年龄必须是介于 0 到 120 之间的数字', 400);
    }
  }

  // Check duplicate
  const [existing] = await pool.query('SELECT id FROM `tu_sys_user` WHERE username = ?', [username]);
  if (existing.length > 0) {
    return fail(ctx, '该用户名已存在', 409);
  }

  // Validate ability tier
  const validTiers = ['A', 'B', 'C', 'D'];
  const abilityTier = validTiers.includes(ability_tier) ? ability_tier : 'C';

  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, SALT_ROUNDS);

  const [result] = await pool.query(
    `INSERT INTO \`tu_sys_user\` (username, password_hash, jersey_number, age, phone, position, ability_tier)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [username, passwordHash, jersey_number ?? null, playerAge, phone || '', position || null, abilityTier]
  );

  success(ctx, { id: result.insertId, username, ability_tier: abilityTier, age: playerAge }, '球员添加成功');
});

/**
 * PUT /api/player/:id/ability-and-position
 * Body: { ability_tier: 'A'|'B'|'C'|'D', position: string }
 * Requires admin or editor.
 */
router.put('/:id/ability-and-position', requireAdminOrEditor, async (ctx) => {
  const targetId = parseInt(ctx.params.id, 10);
  const { ability_tier, position, age } = ctx.request.body || {};

  // Validate ability_tier
  const validTiers = ['A', 'B', 'C', 'D'];
  if (ability_tier && !validTiers.includes(ability_tier)) {
    return fail(ctx, `无效的实力等级，可选: ${validTiers.join(', ')}`, 400);
  }

  // Validate age
  let playerAge = undefined;
  if (age !== undefined) {
    if (age === null || age === '') {
      playerAge = null;
    } else {
      playerAge = parseInt(age, 10);
      if (isNaN(playerAge) || playerAge < 0 || playerAge > 120) {
        return fail(ctx, '年龄必须是介于 0 到 120 之间的数字', 400);
      }
    }
  }

  // Check target exists
  const [target] = await pool.query('SELECT id FROM `tu_sys_user` WHERE id = ?', [targetId]);
  if (target.length === 0) {
    return fail(ctx, '目标用户不存在', 404);
  }

  // Build fields to update
  const fields = [];
  const values = [];

  if (ability_tier !== undefined) {
    fields.push('ability_tier = ?');
    values.push(ability_tier);
  }
  if (position !== undefined) {
    fields.push('position = ?');
    values.push(position ? position.trim() : null);
  }
  if (playerAge !== undefined) {
    fields.push('age = ?');
    values.push(playerAge);
  }

  if (fields.length === 0) {
    return fail(ctx, '没有需要更新的字段', 400);
  }

  values.push(targetId);

  await pool.query(
    `UPDATE \`tu_sys_user\` SET ${fields.join(', ')} WHERE id = ?`,
    values
  );

  success(ctx, { user_id: targetId, ability_tier, position, age: playerAge }, '球员能力和位置更新成功');
});

/**
 * PUT /api/player/:id/role
 * Body: { role: 'admin' | 'editor' | 'member' }
 * Requires admin. Updates the target user's role.
 */
router.put('/:id/role', requireAdmin, async (ctx) => {
  const targetId = parseInt(ctx.params.id, 10);
  const { role } = ctx.request.body || {};

  if (!VALID_ROLES.includes(role)) {
    return fail(ctx, `无效角色，可选: ${VALID_ROLES.join(', ')}`, 400);
  }

  // Prevent admin from demoting themselves
  if (targetId === ctx.state.user.id && role !== 'admin') {
    return fail(ctx, '不能修改自己的角色', 400);
  }

  const [target] = await pool.query('SELECT id FROM `tu_sys_user` WHERE id = ?', [targetId]);
  if (target.length === 0) {
    return fail(ctx, '目标用户不存在', 404);
  }

  await pool.query('UPDATE `tu_sys_user` SET role = ? WHERE id = ?', [role, targetId]);
  success(ctx, null, '角色更新成功');
});

/**
 * PUT /api/player/:id/jersey-number
 * Body: { jersey_number: number | null }
 * Requires admin or captain.
 */
router.put('/:id/jersey-number', async (ctx) => {
  const targetId = parseInt(ctx.params.id, 10);
  const { jersey_number } = ctx.request.body || {};

  // Role check: admin or captain
  const userId = ctx.state.user.id;
  const [userRows] = await pool.query('SELECT role FROM `tu_sys_user` WHERE id = ?', [userId]);
  if (!userRows.length) return fail(ctx, '用户不存在', 404);
  if (userRows[0].role !== 'admin' && userRows[0].role !== 'captain') {
    return fail(ctx, '权限不足：仅队长和管理员可设置号码', 403);
  }

  // Validate jersey number
  if (jersey_number !== null && jersey_number !== undefined) {
    if (typeof jersey_number !== 'number' || jersey_number < 0 || jersey_number > 999) {
      return fail(ctx, '球衣号码必须在 0-999 之间', 400);
    }
  }

  // Check target exists
  const [target] = await pool.query('SELECT id FROM `tu_sys_user` WHERE id = ?', [targetId]);
  if (!target.length) return fail(ctx, '目标用户不存在', 404);

  await pool.query(
    'UPDATE `tu_sys_user` SET jersey_number = ? WHERE id = ?',
    [jersey_number ?? null, targetId]
  );

  success(ctx, { user_id: targetId, jersey_number }, '号码更新成功');
});

module.exports = router;
