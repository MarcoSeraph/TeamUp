import { ref, computed, unref, type Ref } from 'vue'
import { get, post, put } from '@/utils/request'
import { toast, toastSuccess, showLoading, hideLoading, showConfirm } from '@/utils/feedback'
import { useUserStore } from '@/stores/user'
import type { MatchInfo, SignupInfo } from '@/types'

export function useMatchDetail(matchIdInput: number | Ref<number>) {
  const mid = computed(() => unref(matchIdInput))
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
    return (isCreator.value || role === 'admin') && (match.value.status === 'open' || match.value.status === 'full') && !match.value.end_time
  })

  const canRecord = computed(() => {
    const role = userStore.userInfo.role
    return role === 'admin' || role === 'editor' || isCreator.value
  })

  /** Whether the current user can manage lineups (admin or captain) */
  const canManageLineup = computed(() => {
    const role = userStore.userInfo.role
    return role === 'admin' || role === 'captain'
  })

  /** Whether a lineup exists for this match */
  const hasLineup = ref(false)
  const lineupStatus = ref<string | null>(null)
  const lineupSetCount = ref(0)

  const progressPercent = computed(() => {
    if (match.value.max_players === 0) return 0
    const totalConfirmed = match.value.confirmed_count + (match.value.guests_count || 0)
    return Math.min((totalConfirmed / match.value.max_players) * 100, 100)
  })

  async function loadDetail() {
    loading.value = true
    try {
      const matchRes = await get<any>(`/match/${mid.value}`)
      const attendanceRes = await get<{ confirmed: SignupInfo[], waiting: SignupInfo[] }>(`/attendance/${mid.value}`)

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
        const statsRes = await get<any>(`/stats/match/${mid.value}`)
        matchStats.value = statsRes.data || []
      } else {
        matchStats.value = []
      }

      // Find my signup status
      const userId = userStore.userInfo.id
      const foundConfirmed = confirmed.value.find(p => p.user_id === userId)
      const foundWaiting = waiting.value.find(p => p.user_id === userId)
      mySignup.value = foundConfirmed || foundWaiting || null

      // Fire-and-forget: check lineup status (don't block)
      loadLineupStatus()

    } catch (error) {
      console.error('Failed to load match detail:', error)
      toast('加载失败')
    } finally {
      loading.value = false
    }
  }

  async function loadLineupStatus() {
    try {
      const res = await get<any>(`/lineup/match/${mid.value}/active`)
      const lineups = res.data?.lineups || []
      // Has lineup if any set has data
      const filled = lineups.filter((l: any) => l.lineup !== null || l.players?.length > 0)
      hasLineup.value = filled.length > 0
      lineupSetCount.value = filled.length
      // Prefer published over draft for status display
      const hasPublished = filled.some((l: any) => l.lineup?.status === 'published')
      lineupStatus.value = hasPublished ? 'published' : filled.length > 0 ? 'draft' : null
    } catch {
      hasLineup.value = false
      lineupStatus.value = null
      lineupSetCount.value = 0
    }
  }

  async function handleSignup(guestsCount: number = 0) {
    submitting.value = true
    showLoading('报名中...')
    try {
      await post('/attendance/signup', { match_id: mid.value, guests_count: guestsCount })
      hideLoading()
      toastSuccess('报名成功 ⚽')
      await loadDetail()
    } catch (error) {
      hideLoading()
    } finally {
      submitting.value = false
    }
  }

  async function handleCancel() {
    try {
      await showConfirm({
        title: '确认取消',
        message: '确定要取消报名吗？',
        confirmText: '确认取消',
        cancelText: '再想想',
      })

      submitting.value = true
      showLoading('取消中...')

      await post('/attendance/cancel', { match_id: mid.value })
      hideLoading()
      toast('已取消报名')
      await loadDetail()
    } catch (error) {
      hideLoading()
    } finally {
      submitting.value = false
    }
  }

  async function handleCloseMatch() {
    try {
      await showConfirm({
        title: '结束比赛',
        message: '确定要结束这场比赛并进行结算吗？结束后将无法报名或取消。',
        confirmText: '确定结束',
        cancelText: '取消',
      })

      submitting.value = true
      showLoading('操作中...')

      await put(`/match/${mid.value}`, { status: 'closed' })
      hideLoading()
      toastSuccess('比赛已结束 ⚽')
      await loadDetail()
    } catch (error) {
      hideLoading()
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
    canManageLineup,
    hasLineup,
    lineupStatus,
    lineupSetCount,
    progressPercent,
    loadDetail,
    loadLineupStatus,
    handleSignup,
    handleCancel,
    handleCloseMatch,
  }
}
