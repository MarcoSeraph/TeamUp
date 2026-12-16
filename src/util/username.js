/**
 * Username rules for the WeChat mp onboarding flow and self-service editing.
 *
 * Contract:
 * - `user.username` is VARCHAR(50) NOT NULL with UNIQUE KEY uk_username and
 *   collation utf8mb4_unicode_ci (case-insensitive).
 * - Rules are deliberately permissive: real club data contains names such as
 *   `Frank（林赞）` and `陈科荣`, so there is no character-set whitelist.
 * - This module is the only authoritative implementation. The mini program
 *   mirrors it in client-mp/src/utils/username.ts for instant feedback only;
 *   the server always re-validates.
 */
const crypto = require('crypto');

const USERNAME_MIN_LENGTH = 2;
const USERNAME_MAX_LENGTH = 20;

/** 系统保留前缀，仅约束用户手动输入；系统自身生成的值不经过此校验 */
const RESERVED_PREFIXES = ['wx_', 'player_'];

const GENERATED_PREFIX = 'player_';
const TEMP_PREFIX = 'tmp_';
const TEMP_HASH_LENGTH = 16;

/** 按 Unicode 码点计数，避免 emoji / 代理对被算成 2 个字符 */
function charLength(value) {
  return [...value].length;
}

/**
 * 校验用户手动输入的用户名。
 *
 * @param {*} raw 原始入参，可能是任意类型
 * @param {{ current?: string }} [options] current: 该账号当前用户名
 * @returns {{ provided: false } |
 *           { provided: true, ok: boolean, value?: string, unchanged?: boolean, message?: string }}
 *   - provided=false 表示「未提供」，由调用方决定是否走自动生成
 *   - provided=true 且 unchanged=true 表示与当前值相同，调用方应跳过写入
 */
function validateUsername(raw, options = {}) {
  const { current = '' } = options;

  // 类型守卫：null 会被 String() 强转成 "null"（长度 4 且全为字母），不拦会误判通过
  if (typeof raw !== 'string') return { provided: false };

  const value = raw.trim();
  if (value === '') return { provided: false };

  // 原样提交自己当前的用户名时跳过校验。
  // 缺了这条，系统生成的 player_xxxxxx 会让用户连昵称都保存不了。
  if (current && value === current) {
    return { provided: true, ok: true, value, unchanged: true };
  }

  const length = charLength(value);
  if (length < USERNAME_MIN_LENGTH || length > USERNAME_MAX_LENGTH) {
    return {
      provided: true,
      ok: false,
      message: `用户名长度需为 ${USERNAME_MIN_LENGTH}-${USERNAME_MAX_LENGTH} 个字符`,
    };
  }
  if (/\s/.test(value)) {
    return { provided: true, ok: false, message: '用户名不能包含空格' };
  }
  if (value.includes('@')) {
    return { provided: true, ok: false, message: '用户名不能包含 @' };
  }

  // 与 utf8mb4_unicode_ci 保持一致的大小写不敏感比较
  const lowered = value.toLowerCase();
  if (RESERVED_PREFIXES.some((prefix) => lowered.startsWith(prefix))) {
    return { provided: true, ok: false, message: '该用户名不可用，请换一个' };
  }

  return { provided: true, ok: true, value };
}

/** 可读短号：player_ + 补零到 6 位的自增 id */
function buildGeneratedUsername(id) {
  return `${GENERATED_PREFIX}${String(id).padStart(6, '0')}`;
}

/**
 * 建号时写入的临时占位名，固定 20 字符。
 *
 * 不能用 `wx_<openid>`：openid 列是 VARCHAR(64) 而 username 列只有 VARCHAR(50)，
 * mock 模式下 openid 长度不受控，会溢出（ER_DATA_TOO_LONG）或被静默截断后撞唯一键。
 */
function buildTempUsername(openid) {
  const hash = crypto.createHash('sha256').update(String(openid)).digest('hex');
  return `${TEMP_PREFIX}${hash.slice(0, TEMP_HASH_LENGTH)}`;
}

/** 短号已被占用时的降级名，形如 player_000042_1a2b */
function buildFallbackUsername(id) {
  return `${buildGeneratedUsername(id)}_${crypto.randomBytes(2).toString('hex')}`;
}

module.exports = {
  validateUsername,
  buildGeneratedUsername,
  buildTempUsername,
  buildFallbackUsername,
  USERNAME_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  RESERVED_PREFIXES,
};
