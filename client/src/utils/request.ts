import axios from 'axios'
import type { AxiosRequestConfig } from 'axios'
import { showToast } from 'vant'
import router from '@/router'
import type { ApiResponse } from '@/types'

const service = axios.create({
  baseURL: '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor
service.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Response interceptor
service.interceptors.response.use(
  (response) => {
    const res = response.data as ApiResponse

    if (res.code === 200) {
      return res as unknown as typeof response
    }

    if (res.code === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('userInfo')
      router.push('/login')
      showToast({ message: '登录已过期，请重新登录', position: 'top' })
      return Promise.reject(new Error(res.msg || '未授权'))
    }

    showToast({ message: res.msg || '请求失败', position: 'top' })
    return Promise.reject(new Error(res.msg || '请求失败'))
  },
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('userInfo')
      router.push('/login')
      showToast({ message: '登录已过期，请重新登录', position: 'top' })
    } else {
      const msg = error.response?.data?.msg || error.message || '网络错误'
      showToast({ message: msg, position: 'top' })
    }
    return Promise.reject(error)
  }
)

export async function get<T = unknown>(
  url: string,
  params?: Record<string, unknown>,
  config?: AxiosRequestConfig
): Promise<ApiResponse<T>> {
  const res = await service.get(url, { params, ...config })
  return res as unknown as ApiResponse<T>
}

export async function post<T = unknown>(
  url: string,
  data?: Record<string, unknown> | unknown,
  config?: AxiosRequestConfig
): Promise<ApiResponse<T>> {
  const res = await service.post(url, data, config)
  return res as unknown as ApiResponse<T>
}

export async function put<T = unknown>(
  url: string,
  data?: Record<string, unknown> | unknown,
  config?: AxiosRequestConfig
): Promise<ApiResponse<T>> {
  const res = await service.put(url, data, config)
  return res as unknown as ApiResponse<T>
}

export async function del<T = unknown>(
  url: string,
  config?: AxiosRequestConfig
): Promise<ApiResponse<T>> {
  const res = await service.delete(url, config)
  return res as unknown as ApiResponse<T>
}

export default service
