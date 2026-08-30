import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { get, post } from '@/utils/request'
import type { UserInfo, LoginData, RegisterParams } from '@/types'

export const useUserStore = defineStore('user', () => {
  const token = ref<string>(localStorage.getItem('token') || '')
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

  // Initialize userInfo from localStorage
  const cached = localStorage.getItem('userInfo')
  if (cached) {
    try {
      Object.assign(userInfo.value, JSON.parse(cached))
    } catch {
      localStorage.removeItem('userInfo')
    }
  }

  async function login(username: string, password: string) {
    const res = await post<LoginData>('/auth/login', { username, password })
    token.value = res.data.token
    userInfo.value = res.data.user
    localStorage.setItem('token', res.data.token)
    localStorage.setItem('userInfo', JSON.stringify(res.data.user))
    return res
  }

  async function register(params: RegisterParams) {
    const res = await post<LoginData>('/auth/register', params)
    token.value = res.data.token
    userInfo.value = res.data.user
    localStorage.setItem('token', res.data.token)
    localStorage.setItem('userInfo', JSON.stringify(res.data.user))
    return res
  }

  async function fetchProfile() {
    const res = await get<UserInfo>('/auth/profile')
    userInfo.value = res.data
    localStorage.setItem('userInfo', JSON.stringify(res.data))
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
    localStorage.removeItem('token')
    localStorage.removeItem('userInfo')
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
  }
})
