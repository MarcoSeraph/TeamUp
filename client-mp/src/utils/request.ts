import type { ApiResponse } from '@/types'
import { STORAGE_KEYS, getString, removeStorage } from '@/utils/storage'

/**
 * uni.request 封装 —— 替代 H5 版 axios（R1）。
 * 行为对齐 client/src/utils/request.ts：baseURL / token header / 统一错误 toast / 401 清登录态。
 *
 * 说明：
 * - 开发期在微信开发者工具里可直连 localhost（manifest 已关 urlCheck）。
 * - 生产环境通过 VITE_API_BASE_URL 注入 https 域名（须在公众平台配置 request 合法域名）。
 */
export const API_BASE_URL: string =
  (import.meta.env?.VITE_API_BASE_URL as string | undefined) || 'http://localhost:3000/api'

/** 静态资源（图片）站点 origin，例如 http://localhost:3000 */
export const ASSET_ORIGIN: string = API_BASE_URL.replace(/\/api\/?$/, '')

/**
 * 会话失效事件名。
 * 请求层只负责清 storage，Pinia 内存态由 App.vue 订阅该事件后重置——
 * 两边都清，登录页才不会因为内存里残留的 token 误判为「已登录」。
 */
export const AUTH_EXPIRED_EVENT = 'auth:expired'

function showToast(title: string) {
  uni.showToast({ title, icon: 'none' })
}

function clearAuthState() {
  removeStorage(STORAGE_KEYS.TOKEN)
  removeStorage(STORAGE_KEYS.USER_INFO)
}

function handleUnauthorized() {
  clearAuthState()
  // 不 emit 的话 store.token 仍非空，登录页 onShow 会走「已登录」分支卡在 pending
  uni.$emit(AUTH_EXPIRED_EVENT)
  uni.reLaunch({ url: '/pages/login/index' })
  showToast('登录已过期，请重新登录')
}

interface RequestOptions {
  header?: Record<string, string>
  timeout?: number
}

function request<T = unknown>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  url: string,
  data?: Record<string, unknown> | unknown,
  options?: RequestOptions
): Promise<ApiResponse<T>> {
  const token = getString(STORAGE_KEYS.TOKEN)
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${API_BASE_URL}${url}`,
      method,
      data: data as Record<string, unknown> | undefined,
      timeout: options?.timeout ?? 15000,
      header: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options?.header || {}),
      },
      success: (res) => {
        const body = res.data as ApiResponse

        if (res.statusCode === 401 || body?.code === 401) {
          handleUnauthorized()
          reject(new Error(body?.msg || '未授权'))
          return
        }

        if (body && body.code === 200) {
          resolve(body as ApiResponse<T>)
          return
        }

        const msg = body?.msg || '请求失败'
        showToast(msg)
        reject(new Error(msg))
      },
      fail: (err) => {
        const msg = err?.errMsg || '网络错误'
        showToast(msg)
        reject(new Error(msg))
      },
    })
  })
}

export async function get<T = unknown>(
  url: string,
  params?: Record<string, unknown>,
  config?: RequestOptions
): Promise<ApiResponse<T>> {
  return request<T>('GET', url, params, config)
}

export async function post<T = unknown>(
  url: string,
  data?: Record<string, unknown> | unknown,
  config?: RequestOptions
): Promise<ApiResponse<T>> {
  return request<T>('POST', url, data, config)
}

export async function put<T = unknown>(
  url: string,
  data?: Record<string, unknown> | unknown,
  config?: RequestOptions
): Promise<ApiResponse<T>> {
  return request<T>('PUT', url, data, config)
}

export async function del<T = unknown>(
  url: string,
  config?: RequestOptions
): Promise<ApiResponse<T>> {
  return request<T>('DELETE', url, undefined, config)
}
