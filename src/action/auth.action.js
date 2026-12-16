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
const {
  validateUsername,
  buildGeneratedUsername,
  buildTempUsername,
  buildFallbackUsername,
} = require('../util/username');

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
    branch_id: user.branch_id ?? 1,
    branch_name: user.branch_name || '',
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
 * Body: { code, switch_account? } — code comes from wx.login().
 *
 * Responses:
 * - openid already bound to an account -> { status: 'ok', token, user }
 * - openid unknown                     -> { status: 'unbound', bind_ticket }
 *   (bind_ticket is consumed by /wx-bind or /wx-create)
 * - switch_account === true            -> { status: 'unbound', bind_ticket }
 *   即便 openid 已绑定也强制下发票据，供登录页「切换其他账号」使用
 *   （openid 迁到哪个账号由 /wx-bind 用账号密码校验后决定，
 *    票据本身只是「这个微信持有者」的凭证，这里不下发会话）
 */
router.post('/wx-login', async (ctx) => {
  const { code, switch_account } = ctx.request.body || {};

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

  // 切换账号意图：直接用同一个 openid 换一张 bind_ticket，不查库也不发会话
  if (switch_account === true) {
    return success(ctx, {
      status: 'unbound',
      bind_ticket: signBindTicket(openid),
    }, '请用账号密码确认要切换到的账号');
  }

  const [rows] = await pool.query(
    `SELECT u.id, u.username, u.nickname, u.avatar_url, u.position, u.jersey_number, u.ability_tier, u.role, u.branch_id,
            b.name AS branch_name
     FROM \`tu_sys_user\` u
     LEFT JOIN \`tu_club_branch\` b ON u.branch_id = b.id
     WHERE u.openid = ?`,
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
 *
 * 支持「换号」：账号密码校验通过后，若该 openid 目前挂在另一个账号上，把 openid
 * 迁到目标账号（旧账号 openid 置 NULL）。这是登录页「切换其他账号」的唯一出口——
 * 没有它，已绑定微信的用户只能一直登回旧账号。
 *
 * 校验顺序刻意是「查账号 → 验密码 → 查归属 → 迁移」：
 * - 先验密码再动数据，避免用错误密码触发任何写入；
 * - 密码错误回 400 而非 401：401 会被小程序请求层判定为「会话过期」并清态 reLaunch，
 *   用户只是输错密码，不该被踢回登录页。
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

  const [rows] = await pool.query(
    `SELECT u.id, u.username, u.nickname, u.avatar_url, u.position, u.jersey_number, u.ability_tier, u.role, u.openid, u.password_hash, u.branch_id,
            b.name AS branch_name
     FROM \`tu_sys_user\` u
     LEFT JOIN \`tu_club_branch\` b ON u.branch_id = b.id
     WHERE u.username = ?`,
    [username]
  );
  if (rows.length === 0) {
    return fail(ctx, '账号不存在', 404);
  }

  const user = rows[0];

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    return fail(ctx, '用户名或密码错误', 400);
  }

  // Account already bound to a different WeChat
  if (user.openid && user.openid !== openid) {
    return fail(ctx, '该账号已绑定其他微信', 409);
  }

  // 该 openid 已挂在别的账号上 -> 本次绑定等于换号
  let previousOwnerId = null;
  if (user.openid !== openid) {
    const [byOpenid] = await pool.query(
      'SELECT id FROM `tu_sys_user` WHERE openid = ?',
      [openid]
    );
    if (byOpenid.length > 0 && byOpenid[0].id !== user.id) {
      previousOwnerId = byOpenid[0].id;
    }
  }

  if (previousOwnerId !== null) {
    // 两步写必须原子：先摘掉旧号的 openid 释放 uk_openid，再挂到目标账号；
    // 中途失败要回滚，否则旧账号会凭空丢掉微信绑定
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query('UPDATE `tu_sys_user` SET openid = NULL WHERE id = ?', [previousOwnerId]);
      await conn.query('UPDATE `tu_sys_user` SET openid = ? WHERE id = ?', [openid, user.id]);
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } else if (user.openid !== openid) {
    await pool.query('UPDATE `tu_sys_user` SET openid = ? WHERE id = ?', [openid, user.id]);
  }

  user.openid = openid;

  return success(ctx, {
    status: 'ok',
    token: signUserToken(user),
    user: publicUser(user),
  }, previousOwnerId !== null ? '已切换账号' : '绑定成功');
});

/**
 * POST /api/auth/wx-create
 * Body: { bind_ticket, nickname?, avatar_url?, branch_id?, username? }
 * Auto-creates a pending account for a brand-new WeChat user.
 *
 * username（选填）：
 * - 提供了且合法且未被占用 -> 直接采用用户填写的值
 * - 提供了但格式非法       -> 400
 * - 提供了但已被占用       -> 409
 * - 未提供 / 空 / 非字符串 -> 自动生成为 player_<补零 id>
 *
 * 落库时先用定长 `tmp_<hash>` 占位（username 是 NOT NULL），拿到自增 id 后再改名。
 * 刻意不用事务：INSERT 一旦成功，pending 账号已经合法可用；把一次外观性改名
 * 包进事务，只会把「名字暂时不好看」升级成「整个注册失败」。
 * 密码为随机值，该账号无法通过用户名密码登录。
 */
router.post('/wx-create', async (ctx) => {
  const { bind_ticket, nickname, avatar_url, branch_id, username } = ctx.request.body || {};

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
    'SELECT id FROM `tu_sys_user` WHERE openid = ?',
    [openid]
  );
  if (existing.length > 0) {
    return fail(ctx, '该微信已绑定账号', 409);
  }

  // 用户名选填：合法值直接采用，格式非法 / 已被占用分别回 400 / 409
  const picked = validateUsername(username);
  let chosenUsername = null;
  if (picked.provided) {
    if (!picked.ok) {
      return fail(ctx, picked.message, 400);
    }
    const [taken] = await pool.query(
      'SELECT id FROM `tu_sys_user` WHERE username = ?',
      [picked.value]
    );
    if (taken.length > 0) {
      return fail(ctx, '该用户名已存在', 409);
    }
    chosenUsername = picked.value;
  }

  // Validate branch_id or fallback to Ningbo (id=1)
  let targetBranchId = 1;
  let branchName = '宁波分舵';
  if (branch_id) {
    const [bRows] = await pool.query('SELECT id, name FROM `tu_club_branch` WHERE id = ? AND is_active = 1', [branch_id]);
    if (bRows.length > 0) {
      targetBranchId = bRows[0].id;
      branchName = bRows[0].name;
    }
  }

  const finalNickname = (nickname && String(nickname).trim()) || '微信用户';
  const finalAvatarUrl = avatar_url || '';
  const tempUsername = chosenUsername || buildTempUsername(openid);
  const randomPassword = crypto.randomBytes(24).toString('hex');
  const passwordHash = await bcrypt.hash(randomPassword, SALT_ROUNDS);

  let insertId;
  try {
    const [result] = await pool.query(
      `INSERT INTO \`tu_sys_user\` (username, password_hash, openid, nickname, avatar_url, role, branch_id)
       VALUES (?, ?, ?, ?, ?, 'pending', ?)`,
      [tempUsername, passwordHash, openid, finalNickname, finalAvatarUrl, targetBranchId]
    );
    insertId = result.insertId;
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      // 区分撞的是哪个唯一键，避免给出误导性提示
      const isOpenidClash = /uk_openid/.test(String(err.sqlMessage || ''));
      return fail(ctx, isOpenidClash ? '该微信已绑定账号' : '该用户名已存在', 409);
    }
    throw err;
  }

  // 未自选用户名时，把临时占位名改写为可读短号 player_000123
  let finalUsername = tempUsername;
  if (!chosenUsername) {
    finalUsername = buildGeneratedUsername(insertId);
    try {
      await pool.query('UPDATE `tu_sys_user` SET username = ? WHERE id = ?', [finalUsername, insertId]);
    } catch (err) {
      if (err.code !== 'ER_DUP_ENTRY') throw err;
      // 极少见：短号被历史/后台数据占用，退化为带随机后缀的名
      finalUsername = buildFallbackUsername(insertId);
      try {
        await pool.query('UPDATE `tu_sys_user` SET username = ? WHERE id = ?', [finalUsername, insertId]);
      } catch (fallbackErr) {
        if (fallbackErr.code !== 'ER_DUP_ENTRY') throw fallbackErr;
        // 两次都被占用：保留临时名。账号已可用，用户可在「我的」页自行改名
        finalUsername = tempUsername;
        console.warn(`[wx-create] 用户 ${insertId} 自动短号生成失败，保留占位名`);
      }
    }
  }

  const user = {
    id: insertId,
    username: finalUsername,
    nickname: finalNickname,
    avatar_url: finalAvatarUrl,
    position: '',
    jersey_number: null,
    ability_tier: null,
    role: 'pending',
    branch_id: targetBranchId,
    branch_name: branchName,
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
    'SELECT id FROM `tu_sys_user` WHERE username = ?',
    [username]
  );

  if (existing.length > 0) {
    return fail(ctx, 'Username already exists', 409);
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  // Insert new user
  const [result] = await pool.query(
    `INSERT INTO \`tu_sys_user\` (username, password_hash, jersey_number, age, phone, position)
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
    'SELECT id, username, password_hash, nickname, role FROM `tu_sys_user` WHERE username = ?',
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
    `SELECT u.id, u.username, u.nickname, u.phone, u.avatar_url, u.position, u.age, u.role, u.branch_id,
            b.name AS branch_name, u.created_at, u.updated_at
     FROM \`tu_sys_user\` u
     LEFT JOIN \`tu_club_branch\` b ON u.branch_id = b.id
     WHERE u.id = ?`,
    [id]
  );

  if (rows.length === 0) {
    return fail(ctx, 'User not found', 404);
  }

  success(ctx, rows[0]);
});

/**
 * PUT /api/auth/update-profile
 * Body: { nickname?, phone?, position?, username? }
 *
 * username（选填）：
 * - 未提供 / 非字符串 / 空串 -> 不修改
 * - 与当前用户名相同         -> 跳过校验并 no-op
 *   （没有这一条，系统自动生成的 player_xxxxxx 会让用户连昵称都改不了）
 * - 格式非法                 -> 400
 * - 已被他人占用             -> 409
 *
 * 改名不需要重签 token：JWT 里的 username 只被 wsServer 的在线事件回显使用，
 * 没有任何鉴权逻辑依赖它（一律走 ctx.state.user.id）。
 */
router.put('/update-profile', async (ctx) => {
  const { nickname, phone, position, username } = ctx.request.body || {};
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

  if (typeof username === 'string' && username.trim() !== '') {
    const [rows] = await pool.query(
      'SELECT username FROM `tu_sys_user` WHERE id = ?',
      [id]
    );
    if (rows.length === 0) {
      return fail(ctx, '用户不存在', 404);
    }

    const checked = validateUsername(username, { current: rows[0].username || '' });
    if (!checked.ok) {
      return fail(ctx, checked.message, 400);
    }

    if (!checked.unchanged) {
      const [taken] = await pool.query(
        'SELECT id FROM `tu_sys_user` WHERE username = ? AND id <> ?',
        [checked.value, id]
      );
      if (taken.length > 0) {
        return fail(ctx, '该用户名已存在', 409);
      }
      fields.push('username = ?');
      values.push(checked.value);
    }
  }

  if (fields.length === 0) {
    return fail(ctx, '没有需要更新的字段', 400);
  }

  values.push(id);

  await pool.query(
    `UPDATE \`tu_sys_user\` SET ${fields.join(', ')} WHERE id = ?`,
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
    'SELECT password_hash FROM `tu_sys_user` WHERE id = ?',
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
    'UPDATE `tu_sys_user` SET password_hash = ? WHERE id = ?',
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
    'UPDATE `tu_sys_user` SET avatar_url = ? WHERE id = ?',
    [avatarUrl, id]
  );

  success(ctx, { avatar_url: avatarUrl }, '头像上传成功');
});

module.exports = router;
