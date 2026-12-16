import { ref } from 'vue'
import { get } from '@/utils/request'
import type { HomeData } from '@/types'
import { useBranchStore } from '@/stores/branch'

export function useHome() {
  const branchStore = useBranchStore()
  const stats = ref({ upcoming_count: 0, my_signups: 0, total_played: 0 })
  const upcomingMatches = ref<HomeData['upcoming_matches']>([])
  const loading = ref(true)

  async function loadData() {
    loading.value = true
    try {
      const res = await get<HomeData>('/home', {
        branch_id: branchStore.currentBranchId,
      })
      stats.value = res.data.stats
      upcomingMatches.value = res.data.upcoming_matches
    } catch (error) {
      console.error('Failed to load home data:', error)
    } finally {
      loading.value = false
    }
  }

  return {
    branchStore,
    stats,
    upcomingMatches,
    loading,
    loadData,
  }
}
