import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { BranchInfo } from '@/types'
import { get } from '@/utils/request'
import { STORAGE_KEYS, getString, setString } from '@/utils/storage'

/** 预置降级分舵（防网络异常或首屏抖动） */
export const DEFAULT_BRANCHES: BranchInfo[] = [
  { id: 1, name: '宁波分舵', city: '宁波', code: 'ningbo', logo_url: '', description: '宁波校友足球分舵（大本营）', is_active: 1 },
  { id: 2, name: '义乌分舵', city: '义乌', code: 'yiwu', logo_url: '', description: '义乌校友足球分舵', is_active: 1 },
  { id: 3, name: '杭州分舵', city: '杭州', code: 'hangzhou', logo_url: '', description: '杭州校友足球分舵', is_active: 1 },
  { id: 4, name: '广州分舵', city: '广州', code: 'guangzhou', logo_url: '', description: '广州校友足球分舵', is_active: 1 },
  { id: 5, name: '川渝分舵', city: '川渝', code: 'chuanyu', logo_url: '', description: '川渝校友足球分舵', is_active: 1 },
]

export const useBranchStore = defineStore('branch', () => {
  const branchList = ref<BranchInfo[]>([...DEFAULT_BRANCHES])

  // 从本地缓存恢复上次选择的分舵，默认 1（宁波分舵）
  const savedBranchId = parseInt(getString(STORAGE_KEYS.CURRENT_BRANCH_ID), 10)
  const currentBranchId = ref<number>(!isNaN(savedBranchId) && savedBranchId > 0 ? savedBranchId : 1)

  const currentBranch = computed(() => {
    return branchList.value.find((b) => b.id === currentBranchId.value) || branchList.value[0] || DEFAULT_BRANCHES[0]
  })

  async function fetchBranches(): Promise<BranchInfo[]> {
    try {
      const res = await get<BranchInfo[]>('/branch/list')
      if (Array.isArray(res.data) && res.data.length > 0) {
        branchList.value = res.data
        if (!branchList.value.some((b) => b.id === currentBranchId.value)) {
          setCurrentBranch(branchList.value[0].id)
        }
      }
    } catch {
      // 网络抖动时保留兜底列表
    }
    return branchList.value
  }

  function setCurrentBranch(id: number) {
    currentBranchId.value = id
    setString(STORAGE_KEYS.CURRENT_BRANCH_ID, String(id))
  }

  return {
    branchList,
    currentBranchId,
    currentBranch,
    fetchBranches,
    setCurrentBranch,
  }
})
