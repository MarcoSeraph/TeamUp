import { ref, computed, unref, type Ref } from 'vue'
import { get } from '@/utils/request'
import type { LineupInfo } from '@/types'

export function useLineupHistory(matchIdInput: number | Ref<number>) {
  const mid = computed(() => unref(matchIdInput))
  const loading = ref(true)
  const history = ref<LineupInfo[]>([])

  async function load() {
    loading.value = true
    try {
      const res = await get<LineupInfo[]>(`/lineup/match/${mid.value}/history`)
      history.value = res.data || []
    } finally {
      loading.value = false
    }
  }

  return { loading, history, load }
}
