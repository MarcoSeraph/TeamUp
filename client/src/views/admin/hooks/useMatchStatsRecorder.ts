import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast, showLoadingToast, closeToast } from 'vant'
import { get, post } from '@/utils/request'
import type { MatchPlayerStat, MatchStatsSubmitItem, SignupInfo } from '@/types'

interface StatsFormItem {
  user_id: number
  nickname: string
  avatar_url: string
  position: string
  goals: number
  assists: number
}

export function useMatchStatsRecorder() {
  const route = useRoute()
  const router = useRouter()
  const matchId = Number(route.params.id)

  const loading = ref(false)
  const submitting = ref(false)
  const matchTitle = ref('')
  const statsForm = ref<StatsFormItem[]>([])

  async function loadData() {
    loading.value = true
    try {
      // Load match detail to get title and attendees
      const matchRes = await get<any>(`/match/${matchId}`)
      matchTitle.value = matchRes.data.title || `比赛 #${matchId}`

      // Load confirmed attendees from /api/attendance/:matchId
      const attendanceRes = await get<{ confirmed: SignupInfo[]; waiting: SignupInfo[]; cancelled: SignupInfo[] }>(`/attendance/${matchId}`)
      const confirmed: SignupInfo[] = attendanceRes.data.confirmed || []

      // Load existing stats (if any)
      const statsRes = await get<MatchPlayerStat[]>(`/stats/match/${matchId}`)
      const existingStats = statsRes.data || []
      const statsMap = new Map<number, MatchPlayerStat>()
      for (const s of existingStats) {
        statsMap.set(s.user_id, s)
      }

      // Merge: use attendance list, overlay existing stats
      statsForm.value = confirmed.map((a) => {
        const existing = statsMap.get(a.user_id)
        return {
          user_id: a.user_id,
          nickname: a.nickname || `球员 #${a.user_id}`,
          avatar_url: a.avatar_url || '',
          position: a.position || '',
          goals: existing?.goals ?? 0,
          assists: existing?.assists ?? 0,
        }
      })
    } catch {
      // handled by interceptor
    } finally {
      loading.value = false
    }
  }

  function incrementGoals(index: number) {
    statsForm.value[index].goals++
  }

  function decrementGoals(index: number) {
    if (statsForm.value[index].goals > 0) {
      statsForm.value[index].goals--
    }
  }

  function incrementAssists(index: number) {
    statsForm.value[index].assists++
  }

  function decrementAssists(index: number) {
    if (statsForm.value[index].assists > 0) {
      statsForm.value[index].assists--
    }
  }

  async function submitStats() {
    const payload: MatchStatsSubmitItem[] = statsForm.value.map((s) => ({
      user_id: s.user_id,
      goals: s.goals,
      assists: s.assists,
    }))

    submitting.value = true
    showLoadingToast({ message: '保存中...', forbidClick: true, duration: 0 })

    try {
      await post(`/stats/match/${matchId}`, { stats: payload })
      closeToast()
      showToast({ message: '数据保存成功 ✅', type: 'success' })
      router.back()
    } catch {
      closeToast()
    } finally {
      submitting.value = false
    }
  }

  onMounted(loadData)

  return {
    matchId,
    matchTitle,
    loading,
    submitting,
    statsForm,
    incrementGoals,
    decrementGoals,
    incrementAssists,
    decrementAssists,
    submitStats,
  }
}
