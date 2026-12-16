/**
 * Finance action — team finance ledger (队费账本).
 * Supports listing, adding records, and retrieving a summary.
 * Prefix: /api/finance
 */
const Router = require('koa-router');
const pool = require('../db/pool');
const { success, fail } = require('../util/response');

const router = new Router({ prefix: '/api/finance' });

/**
 * GET /api/finance/list
 * Query params: page (default 1), pageSize (default 20)
 * Returns paginated finance records with operator info, newest first.
 */
router.get('/list', async (ctx) => {
  const page = Math.max(parseInt(ctx.query.page, 10) || 1, 1);
  const pageSize = Math.min(Math.max(parseInt(ctx.query.pageSize, 10) || 20, 1), 100);
  const offset = (page - 1) * pageSize;

  // Total count
  const [countRows] = await pool.query('SELECT COUNT(*) AS total FROM tu_fin_record');
  const total = countRows[0].total;

  // Paginated records with operator info
  const [rows] = await pool.query(
    `SELECT
       f.id, f.match_id, f.type, f.amount, f.description, f.operator_id, f.created_at,
       u.username AS operator_username,
       u.nickname AS operator_nickname
     FROM tu_fin_record f
     LEFT JOIN \`tu_sys_user\` u ON f.operator_id = u.id
     ORDER BY f.created_at DESC
     LIMIT ? OFFSET ?`,
    [pageSize, offset]
  );

  success(ctx, {
    list: rows,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  });
});

/**
 * POST /api/finance/add
 * Body: { type, amount, description?, match_id? }
 */
router.post('/add', async (ctx) => {
  const { type, amount, description, match_id } = ctx.request.body || {};
  const operatorId = ctx.state.user.id;

  // Validate required fields
  if (!type || !['income', 'expense'].includes(type)) {
    return fail(ctx, 'type must be "income" or "expense"', 400);
  }

  const numAmount = parseFloat(amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    return fail(ctx, 'amount must be a positive number', 400);
  }

  // If match_id is provided, verify the match exists
  if (match_id) {
    const [matchRows] = await pool.query(
      'SELECT id FROM `tu_match_info` WHERE id = ?',
      [match_id]
    );
    if (matchRows.length === 0) {
      return fail(ctx, 'Related match not found', 404);
    }
  }

  const [result] = await pool.query(
    `INSERT INTO tu_fin_record (match_id, type, amount, description, operator_id)
     VALUES (?, ?, ?, ?, ?)`,
    [
      match_id || null,
      type,
      numAmount,
      description || '',
      operatorId,
    ]
  );

  success(ctx, { id: result.insertId }, 'Finance record added successfully');
});

/**
 * GET /api/finance/summary
 * Returns total income, total expense, and current balance.
 */
router.get('/summary', async (ctx) => {
  const [rows] = await pool.query(
    `SELECT
       COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS total_income,
       COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS total_expense
     FROM tu_fin_record`
  );

  const { total_income, total_expense } = rows[0];
  // Convert from string (DECIMAL) to number for balance calculation
  const income = parseFloat(total_income);
  const expense = parseFloat(total_expense);
  const balance = Math.round((income - expense) * 100) / 100;

  success(ctx, {
    total_income: income,
    total_expense: expense,
    balance,
  });
});

module.exports = router;
