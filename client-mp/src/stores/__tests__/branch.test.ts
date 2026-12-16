import { setActivePinia, createPinia } from 'pinia'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { useBranchStore } from '../branch'
import { STORAGE_KEYS } from '@/utils/storage'
import { get } from '@/utils/request'

vi.mock('@/utils/request', () => ({
  get: vi.fn(),
  post: vi.fn(),
}))

describe('Branch Store (mp)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    uni.clearStorageSync()
  })

  it('initializes with default 5 branches and Ningbo as active branch', () => {
    const store = useBranchStore()
    expect(store.branchList.length).toBe(5)
    expect(store.currentBranchId).toBe(1)
    expect(store.currentBranch.name).toBe('宁波分舵')
  })

  it('switches current branch and persists to storage', () => {
    const store = useBranchStore()
    store.setCurrentBranch(5)

    expect(store.currentBranchId).toBe(5)
    expect(store.currentBranch.name).toBe('川渝分舵')
    expect(uni.getStorageSync(STORAGE_KEYS.CURRENT_BRANCH_ID)).toBe('5')
  })

  it('fetches branches from backend API and updates list', async () => {
    const store = useBranchStore()
    const mockBranches = [
      { id: 1, name: '宁波分舵', city: '宁波', code: 'ningbo', logo_url: '', is_active: 1 },
      { id: 2, name: '义乌分舵', city: '义乌', code: 'yiwu', logo_url: '', is_active: 1 },
      { id: 3, name: '杭州分舵', city: '杭州', code: 'hangzhou', logo_url: '', is_active: 1 },
      { id: 4, name: '广州分舵', city: '广州', code: 'guangzhou', logo_url: '', is_active: 1 },
      { id: 5, name: '川渝分舵', city: '川渝', code: 'chuanyu', logo_url: '', is_active: 1 },
    ]

    vi.mocked(get).mockResolvedValueOnce({
      code: 200,
      msg: 'success',
      data: mockBranches,
    })

    const list = await store.fetchBranches()
    expect(list.length).toBe(5)
    expect(store.branchList[4].name).toBe('川渝分舵')
  })

  it('retains fallback branches when fetchBranches fails', async () => {
    const store = useBranchStore()
    vi.mocked(get).mockRejectedValueOnce(new Error('Network error'))

    const list = await store.fetchBranches()
    expect(list.length).toBe(5)
    expect(store.currentBranch.name).toBe('宁波分舵')
  })
})
