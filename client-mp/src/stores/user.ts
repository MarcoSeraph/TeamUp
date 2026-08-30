import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { get, post } from '@/utils/request'
import type { UserInfo, LoginData, RegisterParams, WxAuthData } from '@/types'
import { STORAGE_KEYS, getObject, getString, removeStorage, setStorage } from '@/utils/storage'

export const useUserStore = defineStore('user', () => {
  const token = ref<string>(getString(STORAGE_KEYS.TOKEN))
  const userInfo = ref<UserInfo>({
    id: 0,
    username: '',
    nickname: '',
    position: '',
    avatar_url: '',
    phone: '',
    role: 'member',
  })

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
    userInfo.value = {
      id: 0,
      username: '',
      nickname: '',
      jersey_number: undefined,
      position: '',
      avatar_url: '',
      phone: '',
      role: 'member',
    }
    removeStorage(STORAGE_KEYS.TOKEN)
    removeStorage(STORAGE_KEYS.USER_INFO)
  }

  // --------------- WeChat mp login (Task 2.3) ---------------

  function setSession(newToken: string, user: UserInfo) {
    token.value = newToken
    userInfo.value = user
    setStorage(STORAGE_KEYS.TOKEN, newToken)
    setStorage(STORAGE_KEYS.USER_INFO, user)
  }

  /** wx.login code → /auth/wx-login：已绑定返回会话；未绑定返回 bind_ticket */
  async function wxLogin(code: string): Promise<WxAuthData> {
    const res = await post<WxAuthData>('/auth/wx-login', { code })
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

  /** 用 bind_ticket 为新微信用户建号（role=pending） */
  async function wxCreate(bindTicket: string, nickname: string, avatarUrl?: string): Promise<WxAuthData> {
    const res = await post<WxAuthData>('/auth/wx-create', {
      bind_ticket: bindTicket,
      nickname,
      avatar_url: avatarUrl || '',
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
    setSession,
    wxLogin,
    wxBind,
    wxCreate,
  }
})
