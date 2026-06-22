import { ref } from 'vue'
import { get } from '@/utils/request'
import type { LineupInfo } from '@/types'

export function useLineupHistory(matchId: number) {
  const loading = ref(true)
  const history = ref<LineupInfo[]>([])

  async function load() {
    loading.value = true
    try {
      const res = await get<LineupInfo[]>(`/lineup/match/${matchId}/history`)
      history.value = res.data || []
    } finally {
      loading.value = false
    }
  }

  return { loading, history, load }
}
