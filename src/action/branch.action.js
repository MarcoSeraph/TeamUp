/**
 * Branch action — manages alumni club branches / chapters (校友分舵).
 * Prefix: /api/branch
 */
const Router = require('koa-router');
const pool = require('../db/pool');
const { success, fail } = require('../util/response');

const router = new Router({ prefix: '/api/branch' });

/**
 * GET /api/branch/list
 * Public endpoint: returns all active branches ordered by id ASC.
 */
router.get('/list', async (ctx) => {
  const [rows] = await pool.query(
    'SELECT id, name, city, code, logo_url, description, is_active FROM `tu_club_branch` WHERE is_active = 1 ORDER BY id ASC'
  );
  return success(ctx, rows);
});

/**
 * GET /api/branch/:id
 * Returns branch detail by id.
 */
router.get('/:id', async (ctx) => {
  const { id } = ctx.params;
  const [rows] = await pool.query(
    'SELECT id, name, city, code, logo_url, description, is_active FROM `tu_club_branch` WHERE id = ?',
    [id]
  );
  if (rows.length === 0) {
    return fail(ctx, '分舵不存在', 404);
  }
  return success(ctx, rows[0]);
});

module.exports = router;
