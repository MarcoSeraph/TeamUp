import type { UserInfo, UserRole } from '@/types'
import { STORAGE_KEYS, getObject, getString, setString } from '@/utils/storage'

/**
 * 页面级守卫 —— 替代 H5 版 vue-router 全局 beforeEach（R2）。
 * 小程序没有路由中间件，由 nav.ts 在编程式跳转前调用 checkPageAccess，
 * 各页面 onLoad 时调用 ensurePageAccess 兜底（覆盖分享/扫码直达入口）。
 *
 * 规则对齐 H5 router/index.ts:
 * - 除登录页外均需登录
 * - member 不可进比赛创建页（router/index.ts:112）
 * - admin 三页限管理员/记录员角色（对齐 H5 各页内 isAdmin 门槛）
 */

export interface GuardRule {
  requiresAuth?: boolean
  /** 白名单：已登录但角色不在列表内 → 拒绝 */
  allowedRoles?: UserRole[]
  /** 黑名单：命中角色 → 拒绝（对齐 member 不能建比赛的现状） */
  forbiddenRoles?: UserRole[]
}

/** 公共页（无需登录） */
export const PUBLIC_PAGES = ['pages/login/index']

/** tabBar 四页（OQ-1 默认值） */
export const TAB_PAGES = [
  'pages/home/index',
  'pages/match/list',
  'pages/stats/leaderboard',
  'pages/profile/index',
]

const PAGE_RULES: Record<string, GuardRule> = {
  'pages/match/create': { requiresAuth: true, forbiddenRoles: ['member'] },
  'pagesAdmin/admin/players': { requiresAuth: true, allowedRoles: ['admin'] },
  'pagesAdmin/admin/match-stats': {
    requiresAuth: true,
    allowedRoles: ['admin', 'captain', 'editor'],
  },
  'pagesAdmin/admin/uniform-stats': { requiresAuth: true, allowedRoles: ['admin', 'editor'] },
}

export type GuardReason = 'unauthenticated' | 'forbidden-role'

export interface GuardResult {
  pass: boolean
  /** 未通过时建议跳转目标（带前导斜杠） */
  redirect?: string
  reason?: GuardReason
}

export function getStoredToken(): string {
  return getString(STORAGE_KEYS.TOKEN)
}

export function getStoredRole(): UserRole | null {
  const info = getObject<UserInfo>(STORAGE_KEYS.USER_INFO)
  return info?.role ?? null
}

/**
 * 校验目标页面（pages.json 路径，不带前导斜杠，可带 query）。
 * 未登录访问受限页时，把回跳目标写入 storage（替代 H5 的 ?redirect=）。
 */
export function checkPageAccess(pagePath: string): GuardResult {
  const barePath = pagePath.replace(/^\//, '').split('?')[0]
  if (PUBLIC_PAGES.includes(barePath)) return { pass: true }

  const rule = PAGE_RULES[barePath] ?? { requiresAuth: true }
  const token = getStoredToken()

  if (rule.requiresAuth !== false && !token) {
    setString(STORAGE_KEYS.REDIRECT, pagePath.replace(/^\//, ''))
    return { pass: false, redirect: '/pages/login/index', reason: 'unauthenticated' }
  }

  const role = getStoredRole()
  const roleDenied =
    (rule.allowedRoles && (!role || !rule.allowedRoles.includes(role))) ||
    (rule.forbiddenRoles && !!role && rule.forbiddenRoles.includes(role))
  if (roleDenied) {
    return { pass: false, redirect: '/pages/home/index', reason: 'forbidden-role' }
  }

  return { pass: true }
}

/**
 * 页面 onLoad 内调用：未通过时自动跳转并 toast，返回是否放行。
 */
export function ensurePageAccess(pagePath: string): boolean {
  const result = checkPageAccess(pagePath)
  if (!result.pass && result.redirect) {
    if (result.reason === 'forbidden-role') {
      uni.showToast({ title: '无权访问该页面', icon: 'none' })
      uni.switchTab({ url: result.redirect })
    } else {
      uni.redirectTo({ url: result.redirect })
    }
  }
  return result.pass
}
