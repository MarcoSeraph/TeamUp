import { ref, computed } from 'vue'
import { toast, toastSuccess, showLoading, hideLoading } from '@/utils/feedback'
import { navReplace } from '@/utils/nav'
import { post } from '@/utils/request'
import type { MatchInfo, MatchType } from '@/types'
import { useBranchStore } from '@/stores/branch'

function pad2(n: number): string {
  return n.toString().padStart(2, '0')
}

function formatDatetime(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

export function useMatchCreate() {
  const branchStore = useBranchStore()
  const branchId = ref(branchStore.currentBranchId)
  const title = ref('')
  const location = ref('')
  const maxPlayers = ref(10)
  const costPerPerson = ref(0)
  const description = ref('')
  const matchType = ref<MatchType>('friendly')
  const submitting = ref(false)

  // wot datetime-picker：datetime 类型值为时间戳，time 类型值为 'HH:mm'
  const showStartPicker = ref(false)
  const showEndTimePicker = ref(false)
  const startTimestamp = ref<number>(Date.now())
  const endTimeStr = ref('')

  const displayDate = computed(() => formatDatetime(new Date(startTimestamp.value)))
  const displayEndTime = computed(() => endTimeStr.value)

  function onStartConfirm({ value }: { value: number }) {
    startTimestamp.value = value
    showStartPicker.value = false
  }

  function onEndTimeConfirm({ value }: { value: string }) {
    endTimeStr.value = value
    showEndTimePicker.value = false
  }

  function getMatchDate(): string {
    const d = new Date(startTimestamp.value)
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}:00`
  }

  function getEndTime(): string | undefined {
    if (!endTimeStr.value) return undefined
    const d = new Date(startTimestamp.value)
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${endTimeStr.value}:00`
  }

  async function handleSubmit() {
    if (!title.value.trim()) {
      toast('请输入比赛标题')
      return
    }
    if (!startTimestamp.value) {
      toast('请选择比赛时间')
      return
    }
    if (!location.value.trim()) {
      toast('请输入比赛地点')
      return
    }
    if (maxPlayers.value < 2) {
      toast('至少需要2人')
      return
    }

    submitting.value = true
    showLoading('创建中...')

    try {
      const res = await post<MatchInfo>('/match/create', {
        title: title.value.trim(),
        match_date: getMatchDate(),
        end_time: getEndTime(),
        location: location.value.trim(),
        max_players: maxPlayers.value,
        cost_per_person: costPerPerson.value,
        description: description.value.trim(),
        type: matchType.value,
        branch_id: branchId.value,
      })
      hideLoading()
      toastSuccess('创建成功 ⚽')
      navReplace(`/pages/match/detail?id=${res.data.id}`)
    } catch {
      hideLoading()
    } finally {
      submitting.value = false
    }
  }

  return {
    branchStore,
    branchId,
    title,
    location,
    maxPlayers,
    costPerPerson,
    description,
    matchType,
    submitting,
    showStartPicker,
    showEndTimePicker,
    startTimestamp,
    endTimeStr,
    displayDate,
    displayEndTime,
    onStartConfirm,
    onEndTimeConfirm,
    handleSubmit,
  }
}
