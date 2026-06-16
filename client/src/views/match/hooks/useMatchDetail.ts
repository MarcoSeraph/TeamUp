import { ref, computed } from 'vue'
import { get, post, put } from '@/utils/request'
import { showLoadingToast, closeToast, showToast, showDialog } from 'vant'
import { useUserStore } from '@/stores/user'
import type { MatchInfo, SignupInfo } from '@/types'

export function useMatchDetail(matchId: number) {
  const userStore = useUserStore()
  const loading = ref(true)
  const match = ref<MatchInfo>({
    id: 0,
    title: '',
    match_date: '',
    location: '',
    max_players: 0,
    cost_per_person: 0,
    description: '',
    status: 'open',
    type: 'friendly',
    creator_id: 0,
    creator_nickname: '',
    confirmed_count: 0,
    waiting_count: 0,
    guests_count: 0,
    created_at: '',
  })
  const confirmed = ref<SignupInfo[]>([])
  const waiting = ref<SignupInfo[]>([])
  const mySignup = ref<SignupInfo | null>(null)
  const matchStats = ref<any[]>([])
  const submitting = ref(false)

  const isSignedUp = computed(() => {
    return mySignup.value !== null && mySignup.value.status !== 'cancelled'
  })

  const isCreator = computed(() => {
    return match.value.creator_id === userStore.userInfo.id
  })

  const canSignup = computed(() => {
    return match.value.status === 'open' || match.value.status === 'full'
  })

  const canClose = computed(() => {
    const role = userStore.userInfo.role
    return (isCreator.value || role === 'admin') && (match.value.status === 'open' || match.value.status === 'full')
  })

  const canRecord = computed(() => {
    const role = userStore.userInfo.role
    return role === 'admin' || role === 'editor' || isCreator.value
  })

  const progressPercent = computed(() => {
    if (match.value.max_players === 0) return 0
    const totalConfirmed = match.value.confirmed_count + (match.value.guests_count || 0)
    return Math.min((totalConfirmed / match.value.max_players) * 100, 100)
  })

  async function loadDetail() {
    loading.value = true
    try {
      const matchRes = await get<any>(`/match/${matchId}`)
      const attendanceRes = await get<{ confirmed: SignupInfo[], waiting: SignupInfo[] }>(`/attendance/${matchId}`)
      
      const matchData = matchRes.data
      const counts = matchData.attendance_counts || { confirmed: 0, waiting: 0 }
      
      match.value = {
        ...matchData,
        confirmed_count: counts.confirmed,
        waiting_count: counts.waiting,
      }

      confirmed.value = attendanceRes.data.confirmed || []
      waiting.value = attendanceRes.data.waiting || []

      // If closed or completed, fetch stats
      if (matchData.status === 'closed' || matchData.status === 'completed') {
        const statsRes = await get<any>(`/stats/match/${matchId}`)
        matchStats.value = statsRes.data || []
      } else {
        matchStats.value = []
      }

      // Find my signup status
      const userId = userStore.userInfo.id
      const foundConfirmed = confirmed.value.find(p => p.user_id === userId)
      const foundWaiting = waiting.value.find(p => p.user_id === userId)
      mySignup.value = foundConfirmed || foundWaiting || null

    } catch (error) {
      console.error('Failed to load match detail:', error)
      showToast('加载失败')
    } finally {
      loading.value = false
    }
  }

  async function handleSignup(guestsCount: number = 0) {
    submitting.value = true
    showLoadingToast({ message: '报名中...', forbidClick: true, duration: 0 })
    try {
      await post('/attendance/signup', { match_id: matchId, guests_count: guestsCount })
      closeToast()
      showToast({ message: '报名成功 ⚽', type: 'success' })
      await loadDetail()
    } catch (error) {
      closeToast()
    } finally {
      submitting.value = false
    }
  }

  async function handleCancel() {
    try {
      await showDialog({
        title: '确认取消',
        message: '确定要取消报名吗？',
        confirmButtonText: '确认取消',
        confirmButtonColor: 'var(--color-danger)',
        cancelButtonText: '再想想',
        showCancelButton: true,
      })

      submitting.value = true
      showLoadingToast({ message: '取消中...', forbidClick: true, duration: 0 })

      await post('/attendance/cancel', { match_id: matchId })
      closeToast()
      showToast({ message: '已取消报名', position: 'top' })
      await loadDetail()
    } catch (error) {
      closeToast()
    } finally {
      submitting.value = false
    }
  }

  async function handleCloseMatch() {
    try {
      await showDialog({
        title: '结束比赛',
        message: '确定要结束这场比赛并进行结算吗？结束后将无法报名或取消。',
        confirmButtonText: '确定结束',
        confirmButtonColor: 'var(--color-primary)',
        cancelButtonText: '取消',
        showCancelButton: true,
      })

      submitting.value = true
      showLoadingToast({ message: '操作中...', forbidClick: true, duration: 0 })

      await put(`/match/${matchId}`, { status: 'closed' })
      closeToast()
      showToast({ message: '比赛已结束 ⚽', type: 'success' })
      await loadDetail()
    } catch (error) {
      closeToast()
    } finally {
      submitting.value = false
    }
  }

  return {
    loading,
    match,
    confirmed,
    waiting,
    mySignup,
    matchStats,
    submitting,
    isSignedUp,
    isCreator,
    canSignup,
    canClose,
    canRecord,
    progressPercent,
    loadDetail,
    handleSignup,
    handleCancel,
    handleCloseMatch,
  }
}
