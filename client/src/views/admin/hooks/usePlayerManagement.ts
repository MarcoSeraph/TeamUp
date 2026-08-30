import { ref, computed, onMounted } from 'vue'
import { showToast, showLoadingToast, closeToast, showDialog } from 'vant'
import { get, post, put } from '@/utils/request'
import { useUserStore } from '@/stores/user'
import type { PlayerInfo, UserRole } from '@/types'

export function usePlayerManagement() {
  const userStore = useUserStore()

  const players = ref<PlayerInfo[]>([])
  const loading = ref(false)
  const showAddDialog = ref(false)

  // Add player form
  const addForm = ref({
    username: '',
    nickname: '',
    phone: '',
    position: '' as string,
    ability_tier: 'C' as 'A' | 'B' | 'C' | 'D',
  })

  const currentUserRole = computed(() => userStore.userInfo.role)
  const isAdmin = computed(() => currentUserRole.value === 'admin')
  const canManage = computed(() => currentUserRole.value === 'admin' || currentUserRole.value === 'editor')
  const canManageJersey = computed(() => currentUserRole.value === 'admin' || currentUserRole.value === 'captain')

  const positionOptions = [
    { text: '守门员 (GK)', value: 'GK' },
    { text: '中后卫 (CB)', value: 'CB' },
    { text: '左后卫 (LB)', value: 'LB' },
    { text: '右后卫 (RB)', value: 'RB' },
    { text: '后腰 (CDM)', value: 'CDM' },
    { text: '中场 (CM)', value: 'CM' },
    { text: '前腰 (CAM)', value: 'CAM' },
    { text: '左边锋 (LW)', value: 'LW' },
    { text: '右边锋 (RW)', value: 'RW' },
    { text: '前锋 (ST)', value: 'ST' },
  ]

  const roleLabels: Record<UserRole, string> = {
    admin: '队长',
    captain: '场上队长',
    editor: '记录员',
    member: '球员',
    pending: '待审核',
  }

  const roleOptions: { text: string; value: UserRole }[] = [
    { text: '队长', value: 'admin' },
    { text: '场上队长', value: 'captain' },
    { text: '记录员', value: 'editor' },
    { text: '球员', value: 'member' },
  ]

  async function fetchPlayers() {
    loading.value = true
    try {
      const res = await get<PlayerInfo[]>('/player/list')
      players.value = res.data
    } catch {
      // handled by interceptor
    } finally {
      loading.value = false
    }
  }

  async function approvePlayer(playerId: number) {
    loading.value = true
    showLoadingToast({ message: '通过中...', forbidClick: true, duration: 0 })
    try {
      await put(`/player/${playerId}/role`, { role: 'member' })
      closeToast()
      showToast({ message: '已通过审核', type: 'success' })
      await fetchPlayers()
    } catch {
      closeToast()
    } finally {
      loading.value = false
    }
  }

  function openAddDialog() {
    addForm.value = { username: '', nickname: '', phone: '', position: '', ability_tier: 'C' }
    showAddDialog.value = true
  }

  async function submitAddPlayer() {
    const { username, nickname, phone, position, ability_tier } = addForm.value
    if (!username.trim() || username.trim().length < 3) {
      showToast('用户名至少3个字符')
      return
    }

    showLoadingToast({ message: '添加中...', forbidClick: true, duration: 0 })

    try {
      await post('/player/add', {
        username: username.trim(),
        nickname: nickname.trim(),
        phone: phone.trim(),
        position: position || undefined,
        ability_tier,
      })
      closeToast()
      showToast({ message: '球员添加成功 ⚽', type: 'success' })
      showAddDialog.value = false
      await fetchPlayers()
    } catch {
      closeToast()
    }
  }

  async function changeRole(playerId: number, newRole: UserRole) {
    try {
      await showDialog({
        title: '确认修改角色',
        message: `确定将该球员角色修改为「${roleLabels[newRole]}」吗？`,
        confirmButtonText: '确认',
        cancelButtonText: '取消',
        showCancelButton: true,
      })

      showLoadingToast({ message: '更新中...', forbidClick: true, duration: 0 })
      await put(`/player/${playerId}/role`, { role: newRole })
      closeToast()
      showToast({ message: '角色更新成功', type: 'success' })
      await fetchPlayers()
    } catch {
      closeToast()
    }
  }

  async function updateJerseyNumber(playerId: number, jerseyNumber: number | null) {
    try {
      await put(`/player/${playerId}/jersey-number`, { jersey_number: jerseyNumber })
      showToast({ message: '号码已更新', type: 'success' })
      await fetchPlayers()
    } catch {
      // handled by interceptor
    }
  }

  async function updateAbilityAndPosition(playerId: number, abilityTier: 'A' | 'B' | 'C' | 'D', position: string) {
    try {
      showLoadingToast({ message: '更新中...', forbidClick: true, duration: 0 })
      await put(`/player/${playerId}/ability-and-position`, {
        ability_tier: abilityTier,
        position,
      })
      closeToast()
      showToast({ message: '能力和位置更新成功 ⚽', type: 'success' })
      await fetchPlayers()
    } catch {
      closeToast()
    }
  }

  onMounted(fetchPlayers)

  return {
    players,
    loading,
    showAddDialog,
    addForm,
    currentUserRole,
    isAdmin,
    canManage,
    canManageJersey,
    positionOptions,
    roleLabels,
    roleOptions,
    fetchPlayers,
    openAddDialog,
    submitAddPlayer,
    changeRole,
    approvePlayer,
    updateJerseyNumber,
    updateAbilityAndPosition,
  }
}
