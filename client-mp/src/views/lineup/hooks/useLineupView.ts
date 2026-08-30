import { ref, computed, unref, type Ref } from 'vue'
import { get } from '@/utils/request'
import type { LineupSetData } from '@/types'

export function useLineupView(matchIdInput: number | Ref<number>) {
  const mid = computed(() => unref(matchIdInput))
  const loading = ref(true)
  const allLineups = ref<LineupSetData[]>([])
  const activeSet = ref<number>(1)

  /** Currently displayed lineup set */
  const currentSet = computed(() => {
    return allLineups.value.find(l => l.set_number === activeSet.value) || {
      set_number: activeSet.value,
      lineup: null,
      players: [],
    }
  })

  const lineup = computed(() => currentSet.value.lineup)
  const players = computed(() => currentSet.value.players)

  /** Which set numbers have data */
  const filledSets = computed(() => {
    return allLineups.value
      .filter(l => l.lineup !== null || l.players.length > 0)
      .map(l => l.set_number)
  })

  async function load() {
    loading.value = true
    try {
      const res = await get<{ lineups: LineupSetData[] }>(`/lineup/match/${mid.value}/active`)
      const lineups = res.data?.lineups || []
      allLineups.value = lineups.map(l => ({
        ...l,
        players: l.players.map(p => ({
          ...p,
          pos_x: Number(p.pos_x),
          pos_y: Number(p.pos_y),
        }))
      }))

      // Auto-select first non-empty published set
      const firstPublished = allLineups.value.find(
        l => l.lineup?.status === 'published' || l.players.length > 0
      )
      if (firstPublished) {
        activeSet.value = firstPublished.set_number
      }
    } finally {
      loading.value = false
    }
  }

  async function loadById(lineupId: number) {
    loading.value = true
    try {
      const res = await get<{ lineup: LineupSetData['lineup']; players: LineupSetData['players'] }>(`/lineup/${lineupId}`)
      const data = res.data
      // Place in a single-set array for display
      allLineups.value = [{
        set_number: data.lineup?.set_number || 1,
        lineup: data.lineup,
        players: (data.players || []).map(p => ({
          ...p,
          pos_x: Number(p.pos_x),
          pos_y: Number(p.pos_y),
        })),
      }]
      activeSet.value = allLineups.value[0].set_number
    } finally {
      loading.value = false
    }
  }

  return { loading, allLineups, activeSet, lineup, players, filledSets, load, loadById }
}
