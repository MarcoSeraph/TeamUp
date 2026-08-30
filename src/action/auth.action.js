/**
 * Auth action — handles user registration, login, and profile retrieval.
 * Prefix: /api/auth
 */
const Router = require('koa-router');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const pool = require('../db/pool');
const { success, fail } = require('../util/response');

const router = new Router({ prefix: '/api/auth' });

const SALT_ROUNDS = 10;

// --------------- WeChat Mini Program login (wx-login) ---------------

const WX_APPID = process.env.WX_APPID || '';
const WX_APP_SECRET = process.env.WX_APP_SECRET || '';

/**
 * Exchange a wx.login code for an openid via WeChat code2Session.
 *
 * Mock mode: set WX_MOCK_CODE2SESSION=1 (dev/test only) to treat the
 * code itself as the openid, e.g. code "u123" -> openid "mock_u123".
 */
async function codeToOpenid(code) {
  if (process.env.WX_MOCK_CODE2SESSION === '1') {
    return { openid: `mock_${code}` };
  }

  const url =
    'https://api.weixin.qq.com/sns/jscode2session' +
    `?appid=${encodeURIComponent(WX_APPID)}` +
    `&secret=${encodeURIComponent(WX_APP_SECRET)}` +
    `&js_code=${encodeURIComponent(code)}` +
    '&grant_type=authorization_code';

  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`code2Session HTTP ${resp.status}`);
  }
  const data = await resp.json();
  if (data.errcode) {
    const err = new Error(data.errmsg || 'code2Session failed');
    err.wxErrcode = data.errcode;
    throw err;
  }
  return data;
}

/** Strip sensitive columns before returning a user to the client. */
function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    nickname: user.nickname,
    avatar_url: user.avatar_url || '',
    position: user.position || '',
    jersey_number: user.jersey_number ?? null,
    ability_tier: user.ability_tier || null,
    role: user.role,
  };
}

function signUserToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

/** Create a short-lived ticket carrying the openid for bind/create flows. */
function signBindTicket(openid) {
  return jwt.sign({ type: 'wx-bind', openid }, process.env.JWT_SECRET, { expiresIn: '10m' });
}

/** Verify a bind ticket; throws on invalid/expired or wrong ticket type. */
function verifyBindTicket(ticket) {
  const payload = jwt.verify(ticket, process.env.JWT_SECRET);
  if (payload.type !== 'wx-bind' || !payload.openid) {
    throw new Error('invalid bind ticket');
  }
  return payload;
}

/**
 * POST /api/auth/wx-login
 * Body: { code } — the code from wx.login().
 *
 * Responses:
 * - openid already bound to an account -> { status: 'ok', token, user }
 * - openid unknown                     -> { status: 'unbound', bind_ticket }
 *   (bind_ticket is consumed by /wx-bind or /wx-create)
 */
router.post('/wx-login', async (ctx) => {
  const { code } = ctx.request.body || {};

  if (!code) {
    return fail(ctx, '缺少微信登录 code', 400);
  }

  if (process.env.WX_MOCK_CODE2SESSION !== '1' && (!WX_APPID || !WX_APP_SECRET)) {
    return fail(ctx, '服务端未配置微信小程序凭据（WX_APPID / WX_APP_SECRET）', 500);
  }

  let session;
  try {
    session = await codeToOpenid(code);
  } catch (err) {
    return fail(ctx, `微信登录失败: ${err.message}`, 502);
  }

  const openid = session.openid;
  if (!openid) {
    return fail(ctx, '微信登录失败：未获取到 openid', 502);
  }

  const [rows] = await pool.query(
    'SELECT id, username, nickname, avatar_url, position, jersey_number, ability_tier, role FROM `user` WHERE openid = ?',
    [openid]
  );

  if (rows.length > 0) {
    const user = rows[0];
    return success(ctx, {
      status: 'ok',
      token: signUserToken(user),
      user: publicUser(user),
    }, '登录成功');
  }

  return success(ctx, {
    status: 'unbound',
    bind_ticket: signBindTicket(openid),
  }, '该微信尚未绑定账号');
});

/**
 * POST /api/auth/wx-bind
 * Body: { bind_ticket, username, password }
 * Binds the WeChat openid from the ticket to an existing (username/password) account.
 */
router.post('/wx-bind', async (ctx) => {
  const { bind_ticket, username, password } = ctx.request.body || {};

  if (!bind_ticket || !username || !password) {
    return fail(ctx, '缺少绑定信息', 400);
  }

  let openid;
  try {
    openid = verifyBindTicket(bind_ticket).openid;
  } catch (err) {
    return fail(ctx, '绑定会话已过期，请重新登录', 401);
  }

  // openid must not already belong to another account
  const [byOpenid] = await pool.query(
    'SELECT id FROM `user` WHERE openid = ?',
    [openid]
  );
  if (byOpenid.length > 0) {
    return fail(ctx, '该微信已绑定其他账号', 409);
  }

  const [rows] = await pool.query(
    'SELECT id, username, nickname, avatar_url, position, jersey_number, ability_tier, role, openid, password_hash FROM `user` WHERE username = ?',
    [username]
  );
  if (rows.length === 0) {
    return fail(ctx, '账号不存在', 404);
  }

  const user = rows[0];

  // Account already bound to a different WeChat
  if (user.openid && user.openid !== openid) {
    return fail(ctx, '该账号已绑定其他微信', 409);
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    return fail(ctx, '用户名或密码错误', 401);
  }

  await pool.query('UPDATE `user` SET openid = ? WHERE id = ?', [openid, user.id]);
  user.openid = openid;

  return success(ctx, {
    status: 'ok',
    token: signUserToken(user),
    user: publicUser(user),
  }, '绑定成功');
});

/**
 * POST /api/auth/wx-create
 * Body: { bind_ticket, nickname?, avatar_url? }
 * Auto-creates a pending account for a brand-new WeChat user.
 * username = 'wx_<openid>' placeholder; random unusable password.
 */
router.post('/wx-create', async (ctx) => {
  const { bind_ticket, nickname, avatar_url } = ctx.request.body || {};

  if (!bind_ticket) {
    return fail(ctx, '缺少绑定会话', 400);
  }

  let openid;
  try {
    openid = verifyBindTicket(bind_ticket).openid;
  } catch (err) {
    return fail(ctx, '会话已过期，请重新登录', 401);
  }

  const [existing] = await pool.query(
    'SELECT id FROM `user` WHERE openid = ?',
    [openid]
  );
  if (existing.length > 0) {
    return fail(ctx, '该微信已绑定账号', 409);
  }

  const placeholderUsername = `wx_${openid}`;
  const randomPassword = crypto.randomBytes(24).toString('hex');
  const passwordHash = await bcrypt.hash(randomPassword, SALT_ROUNDS);

  const [result] = await pool.query(
    `INSERT INTO \`user\` (username, password_hash, openid, nickname, avatar_url, role)
     VALUES (?, ?, ?, ?, ?, 'pending')`,
    [
      placeholderUsername,
      passwordHash,
      openid,
      (nickname && String(nickname).trim()) || '微信用户',
      avatar_url || '',
    ]
  );

  const user = {
    id: result.insertId,
    username: placeholderUsername,
    nickname: (nickname && String(nickname).trim()) || '微信用户',
    avatar_url: avatar_url || '',
    position: '',
    jersey_number: null,
    ability_tier: null,
    role: 'pending',
  };

  return success(ctx, {
    status: 'ok',
    token: signUserToken(user),
    user,
  }, '注册成功，等待管理员审核');
});

/**
 * POST /api/auth/register
 * Body: { username, password, jersey_number?, phone?, position? }
 */
router.post('/register', async (ctx) => {
  const { username, password, jersey_number, age, phone, position } = ctx.request.body || {};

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

  // Validate age
  let playerAge = null;
  if (age !== undefined && age !== null && age !== '') {
    playerAge = parseInt(age, 10);
    if (isNaN(playerAge) || playerAge < 0 || playerAge > 120) {
      return fail(ctx, 'Age must be a number between 0 and 120', 400);
    }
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
    `INSERT INTO \`user\` (username, password_hash, jersey_number, age, phone, position)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      username,
      passwordHash,
      jersey_number ?? null,
      playerAge,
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
      age: playerAge,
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
    `SELECT id, username, nickname, phone, avatar_url, position, age, role, created_at, updated_at
     FROM \`user\` WHERE id = ?`,
    [id]
  );

  if (rows.length === 0) {
    return fail(ctx, 'User not found', 404);
  }

  success(ctx, rows[0]);
});

/**
 * PUT /api/auth/update-profile
 * Body: { nickname?, phone?, position? }
 */
router.put('/update-profile', async (ctx) => {
  const { nickname, phone, position } = ctx.request.body || {};
  const { id } = ctx.state.user;

  const fields = [];
  const values = [];

  if (nickname !== undefined) {
    fields.push('nickname = ?');
    values.push(nickname ? nickname.trim() : '');
  }
  if (phone !== undefined) {
    fields.push('phone = ?');
    values.push(phone ? phone.trim() : '');
  }
  if (position !== undefined) {
    fields.push('position = ?');
    values.push(position ? position.trim() : null);
  }

  if (fields.length === 0) {
    return fail(ctx, '没有需要更新的字段', 400);
  }

  values.push(id);

  await pool.query(
    `UPDATE \`user\` SET ${fields.join(', ')} WHERE id = ?`,
    values
  );

  success(ctx, null, '个人信息更新成功');
});

/**
 * PUT /api/auth/change-password
 * Body: { oldPassword, newPassword }
 */
router.put('/change-password', async (ctx) => {
  const { oldPassword, newPassword } = ctx.request.body || {};
  const { id } = ctx.state.user;

  if (!oldPassword || !newPassword) {
    return fail(ctx, '原密码和新密码均不能为空', 400);
  }

  if (newPassword.length < 6) {
    return fail(ctx, '新密码长度至少为 6 位', 400);
  }

  // Fetch current user
  const [rows] = await pool.query(
    'SELECT password_hash FROM `user` WHERE id = ?',
    [id]
  );
  if (rows.length === 0) {
    return fail(ctx, '用户不存在', 404);
  }

  const isMatch = await bcrypt.compare(oldPassword, rows[0].password_hash);
  if (!isMatch) {
    return fail(ctx, '原密码错误', 400);
  }

  const newHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await pool.query(
    'UPDATE `user` SET password_hash = ? WHERE id = ?',
    [newHash, id]
  );

  success(ctx, null, '密码修改成功');
});

/**
 * POST /api/auth/upload-avatar
 * Body: { image }
 */
router.post('/upload-avatar', async (ctx) => {
  const { image } = ctx.request.body || {};
  const { id } = ctx.state.user;

  if (!image) {
    return fail(ctx, '未上传头像数据', 400);
  }

  // Parse base64 image data
  const matches = image.match(/^data:image\/([a-zA-Z+]+);base64,(.+)$/);
  if (!matches || matches.length !== 3) {
    return fail(ctx, '无效的图片格式，必须是 base64 格式', 400);
  }

  const format = matches[1];
  const base64Data = matches[2];
  const buffer = Buffer.from(base64Data, 'base64');

  // Limit to 2MB
  if (buffer.length > 2 * 1024 * 1024) {
    return fail(ctx, '图片大小不能超过 2MB', 400);
  }

  // Target directory
  const uploadDir = path.join(__dirname, '../../server/public/uploads');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  const filename = `${Date.now()}-${Math.round(Math.random() * 1e9)}.${format}`;
  const filePath = path.join(uploadDir, filename);

  fs.writeFileSync(filePath, buffer);

  const avatarUrl = `/uploads/${filename}`;

  // Update DB
  await pool.query(
    'UPDATE `user` SET avatar_url = ? WHERE id = ?',
    [avatarUrl, id]
  );

  success(ctx, { avatar_url: avatarUrl }, '头像上传成功');
});

module.exports = router;
