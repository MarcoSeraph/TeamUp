import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { showLoadingToast, closeToast, showToast } from 'vant'
import { post } from '@/utils/request'
import type { MatchInfo, MatchType } from '@/types'

export function useMatchCreate() {
  const router = useRouter()
  const title = ref('')
  const location = ref('')
  const maxPlayers = ref(10)
  const costPerPerson = ref(0)
  const description = ref('')
  const matchType = ref<MatchType>('friendly')
  const submitting = ref(false)

  const showDatePicker = ref(false)
  const showTimePicker = ref(false)
  const showEndTimePicker = ref(false)
  const selectedDate = ref('')
  const selectedTime = ref('')
  const selectedEndTime = ref('')
  const displayDate = ref('')
  const displayEndTime = ref('')

  const now = new Date()
  const currentDate = [
    now.getFullYear().toString(),
    (now.getMonth() + 1).toString().padStart(2, '0'),
    now.getDate().toString().padStart(2, '0'),
  ]
  const currentTime = [
    now.getHours().toString().padStart(2, '0'),
    now.getMinutes().toString().padStart(2, '0'),
  ]
  const currentEndTime = [
    ((now.getHours() + 2) % 24).toString().padStart(2, '0'),
    now.getMinutes().toString().padStart(2, '0'),
  ]

  function onDateConfirm({ selectedValues }: { selectedValues: string[] }) {
    selectedDate.value = selectedValues.join('-')
    showDatePicker.value = false
    // Auto open time picker
    showTimePicker.value = true
  }

  function onTimeConfirm({ selectedValues }: { selectedValues: string[] }) {
    selectedTime.value = selectedValues.join(':')
    showTimePicker.value = false
    displayDate.value = `${selectedDate.value} ${selectedTime.value}`
  }

  function onEndTimeConfirm({ selectedValues }: { selectedValues: string[] }) {
    selectedEndTime.value = selectedValues.join(':')
    showEndTimePicker.value = false
    displayEndTime.value = selectedEndTime.value
  }

  function getMatchDate(): string {
    if (!selectedDate.value || !selectedTime.value) return ''
    return `${selectedDate.value}T${selectedTime.value}:00`
  }

  function getEndTime(): string | undefined {
    if (!selectedDate.value || !selectedEndTime.value) return undefined
    return `${selectedDate.value}T${selectedEndTime.value}:00`
  }

  async function handleSubmit() {
    if (!title.value.trim()) {
      showToast('请输入比赛标题')
      return
    }
    if (!selectedDate.value || !selectedTime.value) {
      showToast('请选择比赛时间')
      return
    }
    if (!location.value.trim()) {
      showToast('请输入比赛地点')
      return
    }
    if (maxPlayers.value < 2) {
      showToast('至少需要2人')
      return
    }

    submitting.value = true
    showLoadingToast({ message: '创建中...', forbidClick: true, duration: 0 })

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
      })
      closeToast()
      showToast({ message: '创建成功 ⚽', type: 'success' })
      router.replace(`/match/${res.data.id}`)
    } catch {
      closeToast()
    } finally {
      submitting.value = false
    }
  }

  return {
    title,
    location,
    maxPlayers,
    costPerPerson,
    description,
    matchType,
    submitting,
    showDatePicker,
    showTimePicker,
    showEndTimePicker,
    selectedDate,
    selectedTime,
    selectedEndTime,
    displayDate,
    displayEndTime,
    currentDate,
    currentTime,
    currentEndTime,
    onDateConfirm,
    onTimeConfirm,
    onEndTimeConfirm,
    handleSubmit,
  }
}
