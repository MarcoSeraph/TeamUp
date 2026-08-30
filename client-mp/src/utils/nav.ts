import { checkPageAccess, TAB_PAGES, type GuardResult } from '@/utils/guard'
import { STORAGE_KEYS, getString, removeStorage, setString } from '@/utils/storage'

/**
 * 编程式跳转封装 —— 替代 H5 版的 router.push/replace（R2）。
 * 统一处理：目标页守卫（登录 + 角色）、tab 页与普通页 API 区分。
 */

function normalize(url: string): string {
  return url.startsWith('/') ? url : `/${url}`
}

function splitPath(url: string): string {
  return normalize(url).replace(/^\//, '').split('?')[0]
}

function applyGuardFailure(result: GuardResult): void {
  if (!result.redirect) return
  if (result.reason === 'forbidden-role') {
    uni.showToast({ title: '无权访问该页面', icon: 'none' })
    uni.switchTab({ url: result.redirect })
  } else {
    uni.redirectTo({ url: result.redirect })
  }
}

/** 普通页面跳转（保留当前页，目标页可返回） */
export function navTo(url: string): void {
  const access = checkPageAccess(splitPath(url))
  if (!access.pass) {
    applyGuardFailure(access)
    return
  }
  uni.navigateTo({ url: normalize(url) })
}

/** 替换当前页（不可返回） */
export function navReplace(url: string): void {
  const access = checkPageAccess(splitPath(url))
  if (!access.pass) {
    applyGuardFailure(access)
    return
  }
  uni.redirectTo({ url: normalize(url) })
}

/** 切换 tab 页（tabBar 四页之间） */
export function navTab(url: string): void {
  uni.switchTab({ url: normalize(url) })
}

/** 返回上一页；无上级时回首页 */
export function navBack(): void {
  const pages = getCurrentPages()
  if (pages.length > 1) {
    uni.navigateBack({})
  } else {
    uni.switchTab({ url: '/pages/home/index' })
  }
}

/** 去登录页（可选记录登录后的回跳目标） */
export function navToLogin(redirectTarget?: string): void {
  if (redirectTarget) {
    setString(STORAGE_KEYS.REDIRECT, redirectTarget.replace(/^\//, ''))
  }
  uni.redirectTo({ url: '/pages/login/index' })
}

/** 登录成功后消费回跳目标：tab 页用 switchTab，其余 reLaunch */
export function consumeLoginRedirect(): void {
  const target = getString(STORAGE_KEYS.REDIRECT)
  removeStorage(STORAGE_KEYS.REDIRECT)
  if (!target) return
  const bare = splitPath(target)
  if (TAB_PAGES.includes(bare)) {
    uni.switchTab({ url: `/${bare}` })
  } else {
    uni.reLaunch({ url: `/${target}` })
  }
}
