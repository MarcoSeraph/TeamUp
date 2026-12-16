/**
 * 用户名规则 —— 与后端 src/util/username.js 保持一致的镜像实现。
 *
 * 这里只用于表单的即时反馈，服务端仍是唯一权威（前端无法权威判定重名）。
 * 两处不共享模块：服务端是 CommonJS，小程序是 Vite + TS，仓库没有 shared 目录。
 *
 * 规则刻意宽松：球队真实数据里存在 `Frank（林赞）`、`陈科荣` 这类用户名，
 * 因此不做字符集白名单，只限制长度与少数会破坏展示 / 复制的字符。
 */

export const USERNAME_MIN_LENGTH = 2
export const USERNAME_MAX_LENGTH = 20

/** 系统保留前缀，仅约束用户手动输入；系统自动生成的 player_xxxxxx 不经此校验 */
const RESERVED_PREFIXES = ['wx_', 'player_']

export interface UsernameCheck {
  /** false = 未提供（undefined / null / 空串 / 纯空白），由调用方决定是否走自动生成 */
  provided: boolean
  ok: boolean
  value?: string
  /** true = 与当前值相同，调用方应跳过写入 */
  unchanged?: boolean
  message?: string
}

/** 按 Unicode 码点计数，避免 emoji / 代理对被算成 2 个字符 */
function charLength(value: string): number {
  return [...value].length
}

export function validateUsername(raw: unknown, current = ''): UsernameCheck {
  // 类型守卫：null 会被 String() 强转成 "null"（长度 4 且全为字母），不拦会误判通过
  if (typeof raw !== 'string') return { provided: false, ok: false }

  const value = raw.trim()
  if (value === '') return { provided: false, ok: false }

  // 原样提交自己当前的用户名时跳过校验（否则自动生成用户无法保存资料）
  if (current && value === current) {
    return { provided: true, ok: true, value, unchanged: true }
  }

  const length = charLength(value)
  if (length < USERNAME_MIN_LENGTH || length > USERNAME_MAX_LENGTH) {
    return {
      provided: true,
      ok: false,
      message: `用户名长度需为 ${USERNAME_MIN_LENGTH}-${USERNAME_MAX_LENGTH} 个字符`,
    }
  }
  if (/\s/.test(value)) {
    return { provided: true, ok: false, message: '用户名不能包含空格' }
  }
  if (value.includes('@')) {
    return { provided: true, ok: false, message: '用户名不能包含 @' }
  }

  // 与数据库 utf8mb4_unicode_ci 一致的大小写不敏感比较
  const lowered = value.toLowerCase()
  if (RESERVED_PREFIXES.some((prefix) => lowered.startsWith(prefix))) {
    return { provided: true, ok: false, message: '该用户名不可用，请换一个' }
  }

  return { provided: true, ok: true, value }
}
