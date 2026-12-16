import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { get, post } from '@/utils/request'
import type { UserInfo, LoginData, RegisterParams, WxAuthData } from '@/types'
import { STORAGE_KEYS, getObject, getString, removeStorage, setStorage } from '@/utils/storage'

/** 空会话快照：所有「退出登录 / 会话失效」路径共用，避免各处手写出现字段遗漏 */
function emptyUser(): UserInfo {
  return {
    id: 0,
    username: '',
    nickname: '',
    jersey_number: undefined,
    position: '',
    avatar_url: '',
    phone: '',
    role: 'member',
  }
}

export const useUserStore = defineStore('user', () => {
  const token = ref<string>(getString(STORAGE_KEYS.TOKEN))
  const userInfo = ref<UserInfo>(emptyUser())

  const isLoggedIn = computed(() => !!token.value)

  const isAdminOrCaptain = computed(() => {
    return userInfo.value.role === 'admin' || userInfo.value.role === 'captain'
  })

  // Initialize userInfo from uni storage
  const cached = getObject<UserInfo>(STORAGE_KEYS.USER_INFO)
  if (cached) {
    Object.assign(userInfo.value, cached)
  }

  async function login(username: string, password: string) {
    const res = await post<LoginData>('/auth/login', { username, password })
    token.value = res.data.token
    userInfo.value = res.data.user
    setStorage(STORAGE_KEYS.TOKEN, res.data.token)
    setStorage(STORAGE_KEYS.USER_INFO, res.data.user)
    return res
  }

  async function register(params: RegisterParams) {
    const res = await post<LoginData>('/auth/register', params)
    token.value = res.data.token
    userInfo.value = res.data.user
    setStorage(STORAGE_KEYS.TOKEN, res.data.token)
    setStorage(STORAGE_KEYS.USER_INFO, res.data.user)
    return res
  }

  async function fetchProfile() {
    const res = await get<UserInfo>('/auth/profile')
    userInfo.value = res.data
    setStorage(STORAGE_KEYS.USER_INFO, res.data)
    return res
  }

  function logout() {
    token.value = ''
    userInfo.value = emptyUser()
    removeStorage(STORAGE_KEYS.TOKEN)
    removeStorage(STORAGE_KEYS.USER_INFO)
  }

  /**
   * 与 uni storage 重新对齐会话。
   *
   * 小程序里 storage 会先于内存失效（用户清缓存、请求层 401 清态），
   * 而 store 是内存单例、只在创建时读一次 storage。不主动对齐的话，
   * 页面会基于残留的内存 token 误判为「已登录」，表现为清缓存后仍停在 pending。
   */
  function hydrateFromStorage(): void {
    const storedToken = getString(STORAGE_KEYS.TOKEN)
    token.value = storedToken

    if (!storedToken) {
      userInfo.value = emptyUser()
      return
    }

    const cached = getObject<UserInfo>(STORAGE_KEYS.USER_INFO)
    if (cached) userInfo.value = cached
  }

  // --------------- WeChat mp login (Task 2.3) ---------------

  function setSession(newToken: string, user: UserInfo) {
    token.value = newToken
    userInfo.value = user
    setStorage(STORAGE_KEYS.TOKEN, newToken)
    setStorage(STORAGE_KEYS.USER_INFO, user)
  }

  /**
   * wx.login code → /auth/wx-login：已绑定返回会话；未绑定返回 bind_ticket。
   *
   * `switchAccount` 为「切换其他账号」意图：即便该 openid 已绑定，也要求服务端
   * 下发 bind_ticket（且不发会话），供用户用账号密码换绑到另一个账号。
   */
  async function wxLogin(
    code: string,
    options?: { switchAccount?: boolean }
  ): Promise<WxAuthData> {
    const res = await post<WxAuthData>('/auth/wx-login', {
      code,
      switch_account: options?.switchAccount === true,
    })
    if (res.data.status === 'ok' && res.data.token && res.data.user) {
      setSession(res.data.token, res.data.user)
    }
    return res.data
  }

  /** 用 bind_ticket 绑定老账号（username/password） */
  async function wxBind(bindTicket: string, username: string, password: string): Promise<WxAuthData> {
    const res = await post<WxAuthData>('/auth/wx-bind', {
      bind_ticket: bindTicket,
      username,
      password,
    })
    if (res.data.token && res.data.user) {
      setSession(res.data.token, res.data.user)
    }
    return res.data
  }

  /**
   * 用 bind_ticket 为新微信用户建号（role=pending）。
   * username 选填：留空时由后端自动生成 player_000123 形式的短号。
   */
  async function wxCreate(
    bindTicket: string,
    nickname: string,
    avatarUrl?: string,
    branchId?: number,
    username?: string
  ): Promise<WxAuthData> {
    const res = await post<WxAuthData>('/auth/wx-create', {
      bind_ticket: bindTicket,
      nickname,
      avatar_url: avatarUrl || '',
      branch_id: branchId,
      username: (username || '').trim(),
    })
    if (res.data.token && res.data.user) {
      setSession(res.data.token, res.data.user)
    }
    return res.data
  }

  return {
    token,
    userInfo,
    isLoggedIn,
    isAdminOrCaptain,
    login,
    register,
    fetchProfile,
    logout,
    hydrateFromStorage,
    setSession,
    wxLogin,
    wxBind,
    wxCreate,
  }
})
