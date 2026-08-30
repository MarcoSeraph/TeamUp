import { ref } from 'vue'
import { get, put } from '@/utils/request'
import type { ApiResponse } from '@/types'

export interface UniformStatsPlayer {
  id: number
  username: string
  nickname: string
  jersey_number: number | null
  height: number | null
  weight: number | null
  shirt_size: string | null
  last_match_date: string | null
}

export interface UniformListStats {
  avg_height: string | null
  avg_weight: string | null
  count_S: number
  count_M: number
  count_L: number
  count_XL: number
  count_XXL: number
  count_3XL: number
  count_4XL: number
}

export interface UniformListResponse {
  list: UniformStatsPlayer[]
  total: number
  stats: UniformListStats
  page: number
  limit: number
}

export function useUniformStats() {
  const loading = ref(false)
  const saving = ref(false)
  const list = ref<UniformStatsPlayer[]>([])
  const total = ref(0)
  const page = ref(1)
  const limit = ref(10)
  const search = ref('')
  const savingRows = ref<Record<number, 'saving' | 'saved' | 'error' | null>>({})
  const stats = ref<UniformListStats>({
    avg_height: null,
    avg_weight: null,
    count_S: 0,
    count_M: 0,
    count_L: 0,
    count_XL: 0,
    count_XXL: 0,
    count_3XL: 0,
    count_4XL: 0
  })

  async function fetchList() {
    loading.value = true
    try {
      const res = await get<UniformListResponse>('/uniform/list', {
        page: page.value,
        limit: limit.value,
        search: search.value.trim() || undefined
      })
      list.value = res.data?.list || []
      total.value = res.data?.total || 0
      if (res.data?.stats) {
        stats.value = res.data.stats
      }
    } catch {
      list.value = []
      total.value = 0
    } finally {
      loading.value = false
    }
  }

  async function updateUniform(id: number, data: { height: number | null; weight: number | null; shirt_size: string | null }): Promise<boolean> {
    saving.value = true
    savingRows.value[id] = 'saving'
    try {
      await put(`/uniform/${id}`, data)
      savingRows.value[id] = 'saved'
      setTimeout(() => {
        if (savingRows.value[id] === 'saved') {
          savingRows.value[id] = null
        }
      }, 2000)
      return true
    } catch {
      savingRows.value[id] = 'error'
      return false
    } finally {
      saving.value = false
    }
  }

  function handlePageChange(newPage: number) {
    page.value = newPage
    fetchList()
  }

  function handleSearch() {
    page.value = 1
    fetchList()
  }

  return {
    loading,
    saving,
    list,
    total,
    page,
    limit,
    search,
    savingRows,
    stats,
    fetchList,
    updateUniform,
    handlePageChange,
    handleSearch
  }
}
