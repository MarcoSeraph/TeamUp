import { ref, computed, watch, unref, type Ref } from 'vue'
import { get, post, del as httpDel } from '@/utils/request'
import type { LineupInfo, LineupPlayerInfo, LineupSetData, LineupSaveParams, UserInfo } from '@/types'
import { getFormationSlots } from '@/views/lineup/data/formationPresets'
import type { FormationSlot } from '@/views/lineup/data/formationPresets'

const DEFAULT_FORMATION = '2-3-2'
const DEFAULT_TEAM_SIZE = 8 as const

/** Per-set state for a single lineup */
interface SetState {
  lineupId: number | null
  formation: string
  teamSize: 8 | 11
  notes: string
  status: 'draft' | 'published' | null
  creatorNickname: string
  pitchPlayers: LineupPlayerInfo[]
}

function createEmptySetState(): SetState {
  return {
    lineupId: null,
    formation: DEFAULT_FORMATION,
    teamSize: DEFAULT_TEAM_SIZE,
    notes: '',
    status: null,
    creatorNickname: '',
    pitchPlayers: [],
  }
}

export function useTacticalBoard(matchIdInput: number | Ref<number>) {
  const mid = computed(() => unref(matchIdInput))
  // ---- State ----
  const loading = ref(true)
  const saving = ref(false)
  const publishing = ref(false)

  /** Currently active set number (1-3) */
  const activeSet = ref<number>(1)

  /** State for each of the 3 sets */
  const setStates = ref<Record<number, SetState>>({
    1: createEmptySetState(),
    2: createEmptySetState(),
    3: createEmptySetState(),
  })

  const availablePlayers = ref<UserInfo[]>([])
  const selectedSlotIndex = ref<number | null>(null)

  // ---- Computed (derived from active set) ----

  /** Current active set's state */
  const currentSet = computed(() => setStates.value[activeSet.value])

  const formation = computed({
    get: () => currentSet.value.formation,
    set: (val: string) => { currentSet.value.formation = val },
  })
  const teamSize = computed({
    get: () => currentSet.value.teamSize,
    set: (val: 8 | 11) => { currentSet.value.teamSize = val },
  })
  const notes = computed({
    get: () => currentSet.value.notes,
    set: (val: string) => { currentSet.value.notes = val },
  })
  const status = computed(() => currentSet.value.status)
  const creatorNickname = computed(() => currentSet.value.creatorNickname)
  const pitchPlayers = computed({
    get: () => currentSet.value.pitchPlayers,
    set: (val: LineupPlayerInfo[]) => { currentSet.value.pitchPlayers = val },
  })
  const hasLineup = computed(() => currentSet.value.lineupId !== null)

  /** Formation slots matching current formation and team size */
  const formationSlots = computed<FormationSlot[]>(() => {
    return getFormationSlots(formation.value, teamSize.value)
  })

  /** IDs of players already placed on the pitch */
  const assignedUserIds = computed<Set<number>>(() => {
    return new Set(pitchPlayers.value.map(p => p.user_id))
  })

  /** Available players NOT yet placed */
  const unplacedPlayers = computed<UserInfo[]>(() => {
    return availablePlayers.value.filter(p => !assignedUserIds.value.has(p.id))
  })

  /** Whether the current user can edit (only when draft or new) */
  const isEditable = computed(() => {
    return status.value === 'draft' || status.value === null
  })

  // ---- Computed (cross-set) ----

  /** Which sets (1-3) have any lineup data (draft or published) */
  const activeSetNumbers = computed(() => {
    return [1, 2, 3].filter(n => setStates.value[n].lineupId !== null || setStates.value[n].pitchPlayers.length > 0)
  })

  // ---- Helpers ----

  /** Apply loaded data to a specific set */
  function applySetData(setNumber: number, data: LineupSetData) {
    const s = setStates.value[setNumber]
    if (data.lineup) {
      s.lineupId = data.lineup.id
      s.formation = data.lineup.formation
      s.teamSize = data.lineup.team_size as 8 | 11
      s.notes = data.lineup.notes || ''
      s.status = data.lineup.status
      s.creatorNickname = data.lineup.creator_nickname || ''
    } else {
      s.lineupId = null
      s.status = null
    }
    s.pitchPlayers = (data.players || []).map(p => ({
      ...p,
      pos_x: Number(p.pos_x),
      pos_y: Number(p.pos_y),
    }))
  }

  // ---- API calls ----

  async function loadAllLineups() {
    loading.value = true
    try {
      const res = await get<{ lineups: LineupSetData[] }>(`/lineup/match/${mid.value}/active`)
      const lineups = res.data?.lineups || []
      for (const item of lineups) {
        applySetData(item.set_number, item)
      }
    } finally {
      loading.value = false
    }
  }

  async function loadAvailablePlayers() {
    try {
      const res = await get<UserInfo[]>('/player/list')
      availablePlayers.value = res.data || []
    } catch {
      availablePlayers.value = []
    }
  }

  async function saveDraft(): Promise<boolean> {
    if (!validateLineup()) return false

    saving.value = true
    try {
      const params: LineupSaveParams = {
        set_number: activeSet.value,
        formation: formation.value,
        team_size: teamSize.value,
        notes: notes.value || undefined,
        players: pitchPlayers.value.map(p => ({
          user_id: p.user_id,
          pos_x: p.pos_x,
          pos_y: p.pos_y,
          position_label: p.position_label || undefined,
          nickname: p.nickname || p.username || undefined,
          jersey_number: p.jersey_number ?? null,
        })),
      }

      const res = await post<{ lineup: LineupInfo; players: LineupPlayerInfo[] }>(
        `/lineup/match/${mid.value}/draft`,
        params
      )
      const s = setStates.value[activeSet.value]
      s.lineupId = res.data.lineup!.id
      s.status = 'draft'
      return true
    } finally {
      saving.value = false
    }
  }

  async function publishLineup(): Promise<boolean> {
    if (!validateLineup()) return false

    publishing.value = true
    try {
      // First save draft
      const saved = await saveDraft()
      if (!saved) return false

      // Then publish
      await post<{ lineup: LineupInfo; players: LineupPlayerInfo[] }>(
        `/lineup/match/${mid.value}/publish`,
        { set_number: activeSet.value }
      )
      const s = setStates.value[activeSet.value]
      s.status = 'published'
      // Keep pitchPlayers intact — they were already saved by saveDraft() above
      return true
    } finally {
      publishing.value = false
    }
  }

  async function deleteDraft(): Promise<boolean> {
    try {
      await httpDel(`/lineup/match/${mid.value}/draft?set_number=${activeSet.value}`)
      const s = setStates.value[activeSet.value]
      s.lineupId = null
      s.status = null
      s.pitchPlayers = []
      return true
    } catch {
      return false
    }
  }

  async function autoGroup(groupCount: number): Promise<boolean> {
    try {
      saving.value = true
      await post(`/lineup/match/${mid.value}/auto-group`, {
        group_count: groupCount,
        team_size: 8,
      })
      await loadAllLineups()
      return true
    } finally {
      saving.value = false
    }
  }

  // ---- Set switching ----

  /** Switch to a different set, auto-saving the current draft first */
  async function switchSet(setNumber: number): Promise<void> {
    if (setNumber === activeSet.value || setNumber < 1 || setNumber > 3) return

    // Auto-save current draft if it has players and is editable
    if (isEditable.value && pitchPlayers.value.length > 0) {
      await saveDraft()
    }

    activeSet.value = setNumber
    selectedSlotIndex.value = null
  }

  // ---- Lineup manipulation ----

  function validateLineup(): boolean {
    if (pitchPlayers.value.length === 0) {
      return false
    }
    return true
  }

  /** Apply formation: snap all players to preset slot positions */
  function applyFormation() {
    const slots = formationSlots.value
    const numToAssign = Math.min(pitchPlayers.value.length, slots.length)

    const updated = [...pitchPlayers.value]
    for (let i = 0; i < numToAssign; i++) {
      updated[i] = {
        ...updated[i],
        pos_x: slots[i].posX,
        pos_y: slots[i].posY,
        position_label: slots[i].label,
      }
    }
    pitchPlayers.value = updated
  }

  /** Place a player onto a formation slot or free position */
  function placePlayer(player: UserInfo, slotIndex: number | null = null) {
    if (assignedUserIds.value.has(player.id)) return

    let posX = 50
    let posY = 50
    let label: string | null = null

    if (slotIndex !== null && slotIndex < formationSlots.value.length) {
      const slot = formationSlots.value[slotIndex]
      posX = slot.posX
      posY = slot.posY
      label = slot.label
    }

    pitchPlayers.value.push({
      id: 0,
      lineup_id: setStates.value[activeSet.value].lineupId || 0,
      user_id: player.id,
      pos_x: posX,
      pos_y: posY,
      position_label: label,
      jersey_number: player.jersey_number ?? null,
      username: player.username,
      nickname: player.nickname,
      avatar_url: player.avatar_url,
      position: player.position,
    })
  }

  /** Remove a player from the pitch */
  function removePlayer(userId: number) {
    pitchPlayers.value = pitchPlayers.value.filter(p => p.user_id !== userId)
  }

  /** Update a player's position from drag */
  function updatePlayerPosition(payload: { userId: number; posX: number; posY: number }) {
    const player = pitchPlayers.value.find(p => p.user_id === payload.userId)
    if (player) {
      player.pos_x = payload.posX
      player.pos_y = payload.posY
    }
  }

  /** Update a player's position label */
  function updatePlayerLabel(userId: number, label: string) {
    const player = pitchPlayers.value.find(p => p.user_id === userId)
    if (player) {
      player.position_label = label
    }
  }

  // ---- Watchers ----

  watch([formation, teamSize], () => {
    selectedSlotIndex.value = null
  })

  return {
    // State
    loading,
    saving,
    publishing,
    activeSet,
    formation,
    teamSize,
    notes,
    status,
    creatorNickname,
    pitchPlayers,
    availablePlayers,
    selectedSlotIndex,
    // Cross-set info
    activeSetNumbers,
    // Computed
    formationSlots,
    assignedUserIds,
    unplacedPlayers,
    isEditable,
    hasLineup,
    // Actions
    loadAllLineups,
    loadAvailablePlayers,
    saveDraft,
    publishLineup,
    deleteDraft,
    autoGroup,
    switchSet,
    applyFormation,
    placePlayer,
    removePlayer,
    updatePlayerPosition,
    updatePlayerLabel,
  }
}
