import { ref, computed } from 'vue'
import { get } from '@/utils/request'
import type { MatchInfo, MatchListData } from '@/types'
import { useBranchStore } from '@/stores/branch'

export function useMatchList() {
  const branchStore = useBranchStore()
  const activeTab = ref(0)
  const matchList = ref<MatchInfo[]>([])
  const loading = ref(false)
  const finished = ref(false)
  const refreshing = ref(false)
  const page = ref(1)
  const pageSize = 10

  const tabs = [
    { label: '全部', value: '' },
    { label: '报名中', value: 'open' },
    { label: '已满', value: 'full' },
    { label: '已结束', value: 'completed' },
  ]

  const currentStatus = computed(() => tabs[activeTab.value].value)

  async function loadMore() {
    if (finished.value) return
    loading.value = true
    try {
      const params: Record<string, unknown> = {
        page: page.value,
        pageSize,
        branch_id: branchStore.currentBranchId,
      }
      if (currentStatus.value) {
        params.status = currentStatus.value
      }
      const res = await get<MatchListData>('/match/list', params)
      const list = res.data.list || []

      if (page.value === 1) {
        matchList.value = list
      } else {
        matchList.value.push(...list)
      }

      // Check pagination total
      const pagination = (res.data as any).pagination
      const total = pagination ? pagination.total : (res.data.total || 0)

      if (matchList.value.length >= total || list.length < pageSize) {
        finished.value = true
      } else {
        page.value++
      }
    } catch (error) {
      console.error('Failed to load matches:', error)
      finished.value = true
    } finally {
      loading.value = false
    }
  }

  async function onRefresh() {
    refreshing.value = true
    page.value = 1
    finished.value = false
    await loadMore()
    refreshing.value = false
  }

  function onTabChange() {
    page.value = 1
    finished.value = false
    matchList.value = []
    loadMore()
  }

  function switchBranch(branchId: number) {
    branchStore.setCurrentBranch(branchId)
    onTabChange()
  }

  return {
    branchStore,
    activeTab,
    matchList,
    loading,
    finished,
    refreshing,
    tabs,
    currentStatus,
    loadMore,
    onRefresh,
    onTabChange,
    switchBranch,
  }
}
