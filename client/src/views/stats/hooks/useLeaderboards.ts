import { ref, watch, onMounted } from 'vue'
import { get } from '@/utils/request'
import type { LeaderboardData, LeaderboardEntry, MatchType } from '@/types'

type TabKey = 'goals' | 'assists' | 'attendance'
type FilterKey = 'all' | MatchType

export function useLeaderboards() {
  const activeTab = ref<TabKey>('goals')
  const activeFilter = ref<FilterKey>('all')
  const loading = ref(false)
  const totalMatches = ref(0)

  const goalsRank = ref<LeaderboardEntry[]>([])
  const assistsRank = ref<LeaderboardEntry[]>([])
  const attendanceRank = ref<LeaderboardEntry[]>([])

  const tabs: { key: TabKey; label: string; icon: string }[] = [
    { key: 'goals', label: '金靴', icon: '⚽' },
    { key: 'assists', label: '助攻王', icon: '🅰️' },
    { key: 'attendance', label: '出勤王', icon: '🏃' },
  ]

  const filters: { key: FilterKey; label: string }[] = [
    { key: 'all', label: '全部' },
    { key: 'friendly', label: '友谊赛' },
    { key: 'league', label: '联赛' },
    { key: 'cup', label: '杯赛' },
  ]

  async function fetchLeaderboards() {
    loading.value = true
    try {
      const params: Record<string, unknown> = {}
      if (activeFilter.value !== 'all') {
        params.type = activeFilter.value
      }

      const res = await get<LeaderboardData>('/stats/leaderboards', params)
      goalsRank.value = res.data.goals || []
      assistsRank.value = res.data.assists || []
      attendanceRank.value = res.data.attendance || []
      totalMatches.value = res.data.total_matches || 0
    } catch {
      // handled by interceptor
    } finally {
      loading.value = false
    }
  }

  function getMedalEmoji(index: number): string {
    return ['🥇', '🥈', '🥉'][index] || ''
  }

  // Refetch when filter changes
  watch(activeFilter, fetchLeaderboards)

  onMounted(fetchLeaderboards)

  return {
    activeTab,
    activeFilter,
    loading,
    totalMatches,
    goalsRank,
    assistsRank,
    attendanceRank,
    tabs,
    filters,
    fetchLeaderboards,
    getMedalEmoji,
  }
}
