import { describe, it, expect } from 'vitest'
import { checkPageAccess, ensurePageAccess, PUBLIC_PAGES, TAB_PAGES } from '../guard'
import { consumeLoginRedirect, navTo, navToLogin } from '../nav'
import { STORAGE_KEYS } from '../storage'
import type { UserInfo } from '@/types'

function setAuth(token: string, role: UserInfo['role'] | null) {
  uni.setStorageSync(STORAGE_KEYS.TOKEN, token)
  if (role) {
    uni.setStorageSync(STORAGE_KEYS.USER_INFO, { id: 1, username: 'u', role })
  } else {
    uni.removeStorageSync(STORAGE_KEYS.USER_INFO)
  }
}

describe('checkPageAccess (mp 守卫)', () => {
  it('未登录访问受限页 → 拒绝并记录回跳目标', () => {
    setAuth('', 'member')
    const result = checkPageAccess('pages/match/detail?id=3')
    expect(result.pass).toBe(false)
    expect(result.redirect).toBe('/pages/login/index')
    expect(result.reason).toBe('unauthenticated')
    expect(uni.getStorageSync(STORAGE_KEYS.REDIRECT)).toBe('pages/match/detail?id=3')
  })

  it('登录页为公共页', () => {
    setAuth('', null)
    expect(checkPageAccess('pages/login/index').pass).toBe(true)
    expect(PUBLIC_PAGES).toContain('pages/login/index')
  })

  it('member 访问比赛创建页被拒（对齐 H5 router:112）', () => {
    setAuth('tok', 'member')
    const result = checkPageAccess('pages/match/create')
    expect(result.pass).toBe(false)
    expect(result.reason).toBe('forbidden-role')
    expect(result.redirect).toBe('/pages/home/index')
  })

  it('admin 可进比赛创建页', () => {
    setAuth('tok', 'admin')
    expect(checkPageAccess('pages/match/create').pass).toBe(true)
  })

  it('admin 三页：member/游客被拒，对应角色放行', () => {
    setAuth('tok', 'member')
    expect(checkPageAccess('pagesAdmin/admin/players').pass).toBe(false)
    expect(checkPageAccess('pagesAdmin/admin/match-stats').pass).toBe(false)
    expect(checkPageAccess('pagesAdmin/admin/uniform-stats').pass).toBe(false)

    setAuth('tok', 'admin')
    expect(checkPageAccess('pagesAdmin/admin/players').pass).toBe(true)
    expect(checkPageAccess('pagesAdmin/admin/match-stats').pass).toBe(true)
    expect(checkPageAccess('pagesAdmin/admin/uniform-stats').pass).toBe(true)

    setAuth('tok', 'editor')
    expect(checkPageAccess('pagesAdmin/admin/players').pass).toBe(false)
    expect(checkPageAccess('pagesAdmin/admin/match-stats').pass).toBe(true)
    expect(checkPageAccess('pagesAdmin/admin/uniform-stats').pass).toBe(true)

    setAuth('tok', 'captain')
    expect(checkPageAccess('pagesAdmin/admin/match-stats').pass).toBe(true)
    expect(checkPageAccess('pagesAdmin/admin/uniform-stats').pass).toBe(false)
  })

  it('普通受限页登录后放行，tab 页列表与 pages.json 一致', () => {
    setAuth('tok', 'member')
    TAB_PAGES.forEach((p) => expect(checkPageAccess(p).pass).toBe(true))
    expect(checkPageAccess('pages/lineup/history').pass).toBe(true)
    expect(checkPageAccess('pagesTactical/lineup/view').pass).toBe(true)
    expect(checkPageAccess('pagesTactical/lineup/board').pass).toBe(true)
  })
})

describe('ensurePageAccess 页面兜底', () => {
  it('未登录直接访问受限页时 redirectTo 登录页', () => {
    setAuth('', null)
    const pass = ensurePageAccess('pages/match/detail')
    expect(pass).toBe(false)
    expect(uni.redirectTo).toHaveBeenCalledWith({ url: '/pages/login/index' })
  })

  it('角色不通过时 toast + switchTab 回首页', () => {
    setAuth('tok', 'member')
    const pass = ensurePageAccess('pages/match/create')
    expect(pass).toBe(false)
    expect(uni.showToast).toHaveBeenCalled()
    expect(uni.switchTab).toHaveBeenCalledWith({ url: '/pages/home/index' })
  })
})

describe('nav 封装', () => {
  it('navTo 有权限 → navigateTo 带 / 前缀', () => {
    setAuth('tok', 'member')
    navTo('pages/match/detail?id=5')
    expect(uni.navigateTo).toHaveBeenCalledWith({ url: '/pages/match/detail?id=5' })
  })

  it('navTo 无权限 → 改道不进目标页', () => {
    setAuth('tok', 'member')
    navTo('pagesAdmin/admin/players')
    expect(uni.navigateTo).not.toHaveBeenCalled()
    expect(uni.switchTab).toHaveBeenCalledWith({ url: '/pages/home/index' })
  })

  it('navToLogin 记录回跳目标', () => {
    setAuth('', null)
    navToLogin('pages/match/detail?id=7')
    expect(uni.getStorageSync(STORAGE_KEYS.REDIRECT)).toBe('pages/match/detail?id=7')
    expect(uni.redirectTo).toHaveBeenCalledWith({ url: '/pages/login/index' })
  })

  it('consumeLoginRedirect：普通页 reLaunch、tab 页 switchTab、无目标不动', () => {
    setAuth('tok', 'member')

    uni.setStorageSync(STORAGE_KEYS.REDIRECT, 'pages/match/detail?id=9')
    consumeLoginRedirect()
    expect(uni.reLaunch).toHaveBeenCalledWith({ url: '/pages/match/detail?id=9' })

    uni.setStorageSync(STORAGE_KEYS.REDIRECT, 'pages/match/list')
    consumeLoginRedirect()
    expect(uni.switchTab).toHaveBeenCalledWith({ url: '/pages/match/list' })

    consumeLoginRedirect()
    expect(uni.reLaunch).toHaveBeenCalledTimes(1)
    expect(uni.switchTab).toHaveBeenCalledTimes(1)
  })
})
