import { beforeEach, vi } from 'vitest'

/**
 * uni 全局 stub：让依赖 uni.* 的基础设施代码（storage / request / toast / 路由）
 * 可以在 Node 环境的 vitest 中直接运行。
 */
type StorageValue = string | number | boolean | object

const storageMap = new Map<string, StorageValue>()

export const uniStub = {
  // ---- storage（Task 1.1 / 1.2 / 1.3 依赖） ----
  getStorageSync: vi.fn((key: string) => {
    const v = storageMap.get(key)
    return v === undefined ? '' : v
  }),
  setStorageSync: vi.fn((key: string, value: StorageValue) => {
    storageMap.set(key, value)
  }),
  removeStorageSync: vi.fn((key: string) => {
    storageMap.delete(key)
  }),
  clearStorageSync: vi.fn(() => {
    storageMap.clear()
  }),

  // ---- 交互反馈 ----
  showToast: vi.fn(),
  showModal: vi.fn(),
  showLoading: vi.fn(),
  hideLoading: vi.fn(),

  // ---- 网络请求（Task 1.2 依赖） ----
  request: vi.fn(),
  uploadFile: vi.fn(),

  // ---- 路由（Task 1.3 依赖） ----
  navigateTo: vi.fn(),
  redirectTo: vi.fn(),
  switchTab: vi.fn(),
  reLaunch: vi.fn(),
  navigateBack: vi.fn(),

  // ---- 登录（Task 2.3 依赖） ----
  login: vi.fn(),
  getFileSystemManager: vi.fn(),
  connectSocket: vi.fn(),

  // ---- 全局事件（请求层 401 → App.vue 重置 store 的通道） ----
  $emit: vi.fn(),
  $on: vi.fn(),
  $off: vi.fn(),
}

;(globalThis as unknown as Record<string, unknown>).uni = uniStub

beforeEach(() => {
  // 清空调用记录，但保留 mock 实现（供用例按需覆盖返回值）
  vi.clearAllMocks()
  storageMap.clear()
})
