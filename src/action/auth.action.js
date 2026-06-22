/**
 * Auth action — handles user registration, login, and profile retrieval.
 * Prefix: /api/auth
 */
const Router = require('koa-router');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db/pool');
const { success, fail } = require('../util/response');

const router = new Router({ prefix: '/api/auth' });

const SALT_ROUNDS = 10;

/**
 * POST /api/auth/register
 * Body: { username, password, jersey_number?, phone?, position? }
 */
router.post('/register', async (ctx) => {
  const { username, password, jersey_number, phone, position } = ctx.request.body || {};

  // Validate required fields
  if (!username || !password) {
    return fail(ctx, 'Username and password are required', 400);
  }

  if (username.length < 2 || username.length > 50) {
    return fail(ctx, 'Username must be between 2 and 50 characters', 400);
  }

  if (password.length < 6) {
    return fail(ctx, 'Password must be at least 6 characters', 400);
  }

  // Check if username already exists
  const [existing] = await pool.query(
    'SELECT id FROM `user` WHERE username = ?',
    [username]
  );

  if (existing.length > 0) {
    return fail(ctx, 'Username already exists', 409);
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  // Insert new user
  const [result] = await pool.query(
    `INSERT INTO \`user\` (username, password_hash, jersey_number, phone, position)
     VALUES (?, ?, ?, ?, ?)`,
    [
      username,
      passwordHash,
      jersey_number ?? null,
      phone || '',
      position || null,
    ]
  );

  // Sign JWT
  const token = jwt.sign(
    { id: result.insertId, username },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

  success(ctx, {
    token,
    user: {
      id: result.insertId,
      username,
      jersey_number: jersey_number ?? null,
      role: 'pending',
    },
  }, 'Registration successful');
});

/**
 * POST /api/auth/login
 * Body: { username, password }
 */
router.post('/login', async (ctx) => {
  const { username, password } = ctx.request.body || {};

  if (!username || !password) {
    return fail(ctx, 'Username and password are required', 400);
  }

  // Find user by username
  const [rows] = await pool.query(
    'SELECT id, username, password_hash, nickname, role FROM `user` WHERE username = ?',
    [username]
  );

  if (rows.length === 0) {
    return fail(ctx, 'Invalid username or password', 401);
  }

  const user = rows[0];

  // Verify password
  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    return fail(ctx, 'Invalid username or password', 401);
  }

  // Sign JWT
  const token = jwt.sign(
    { id: user.id, username: user.username },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

  success(ctx, {
    token,
    user: {
      id: user.id,
      username: user.username,
      nickname: user.nickname,
      role: user.role,
    },
  }, 'Login successful');
});

/**
 * GET /api/auth/profile
 * Returns full info for the currently authenticated user.
 */
router.get('/profile', async (ctx) => {
  const { id } = ctx.state.user;

  const [rows] = await pool.query(
    `SELECT id, username, nickname, phone, avatar_url, position, role, created_at, updated_at
     FROM \`user\` WHERE id = ?`,
    [id]
  );

  if (rows.length === 0) {
    return fail(ctx, 'User not found', 404);
  }

  success(ctx, rows[0]);
});

module.exports = router;
