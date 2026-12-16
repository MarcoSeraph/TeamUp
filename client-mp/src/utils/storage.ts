/**
 * uni storage 封装 —— 替代 H5 版的浏览器存储（R4）。
 * 集中管理 key 常量，业务代码不允许直接调用 uni.*StorageSync。
 */
export const STORAGE_KEYS = {
  /** 登录 token */
  TOKEN: 'token',
  /** 登录用户信息（JSON 对象） */
  USER_INFO: 'userInfo',
  /** 登录成功后的回跳目标（替代 H5 的 ?redirect= 方案） */
  REDIRECT: 'redirectAfterLogin',
  /** 当前选中的分舵 ID */
  CURRENT_BRANCH_ID: 'currentBranchId',
} as const

export function getString(key: string): string {
  const v = uni.getStorageSync(key)
  if (v === '' || v === null || v === undefined) return ''
  return typeof v === 'string' ? v : String(v)
}

export function getObject<T>(key: string): T | null {
  const v = uni.getStorageSync(key)
  if (v === '' || v === null || v === undefined) return null
  if (typeof v === 'object') return v as T
  try {
    return JSON.parse(v as string) as T
  } catch {
    removeStorage(key)
    return null
  }
}

export function setStorage(key: string, value: unknown): void {
  uni.setStorageSync(key, value)
}

export function setString(key: string, value: string): void {
  uni.setStorageSync(key, value)
}

export function removeStorage(key: string): void {
  uni.removeStorageSync(key)
}
