<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import PitchBoard from '@/components/tactical/PitchBoard.vue'
import FormationSelector from '@/components/tactical/FormationSelector.vue'
import PlayerListDrawer from '@/components/tactical/PlayerListDrawer.vue'
import { useTacticalBoard } from '@/views/lineup/hooks/useTacticalBoard'
import { toast, toastSuccess, showConfirm } from '@/utils/feedback'
import { navBack } from '@/utils/nav'
import type { UserInfo } from '@/types'
import type { FormationSlot } from '@/views/lineup/data/formationPresets'

const matchIdRef = ref(0)

const {
  loading, saving, publishing, activeSet,
  formation, teamSize, notes, status, creatorNickname,
  pitchPlayers, availablePlayers, selectedSlotIndex,
  activeSetNumbers,
  formationSlots, assignedUserIds, unplacedPlayers,
  isEditable, hasLineup,
  loadAllLineups, loadAvailablePlayers,
  saveDraft, publishLineup, deleteDraft,
  autoGroup,
  switchSet,
  applyFormation, placePlayer, removePlayer,
  updatePlayerPosition, updatePlayerLabel,
} = useTacticalBoard(matchIdRef)

// ---- UI state ----
const showFormationPicker = ref(false)
const showPlayerDrawer = ref(false)
const showPlayerActions = ref(false)
const activePlayerId = ref<number | null>(null)
const showAutoGroupSheet = ref(false)

const autoGroupActions = [
  { name: '分为 2 组 (各队 8 人)', value: 2 },
  { name: '分为 3 组 (各队 8 人)', value: 3 },
]

async function onAutoGroupSelect(_action: unknown, index: number) {
  showAutoGroupSheet.value = false
  const action = autoGroupActions[index]
  if (!action) return
  const ok = await autoGroup(action.value)
  if (ok) {
    toastSuccess('分组生成成功 ⚽')
  }
}

// ---- Set labels ----
const setLabels = ['阵容一', '阵容二', '阵容三']

// ---- Computed ----

const statusBadge = computed(() => {
  if (status.value === 'published') return { type: 'success' as const, text: '已发布' }
  if (status.value === 'draft') return { type: 'warning' as const, text: '草稿' }
  return { type: 'default' as const, text: '未保存' }
})

const playerActions = [
  { name: '移除球员', color: 'var(--color-danger)' },
  { name: '取消', color: 'var(--color-text-muted)' },
]

// ---- PitchBoard 绑定 ----

/** 已被占用的槽位 label（按 label 匹配，与 H5 isSlotAssigned 一致） */
const assignedLabels = computed(() => {
  return new Set(pitchPlayers.value.map((p) => p.position_label).filter(Boolean) as string[])
})

function isSlotAssigned(slot: FormationSlot): boolean {
  // Match by position label: when a player is placed via a slot,
  // they keep the slot's label even after being dragged, preventing duplicates.
  return pitchPlayers.value.some((p) => p.position_label === slot.label)
}

/** 空置槽位列表（canvas 绘制指示器） */
const emptySlots = computed(() =>
  formationSlots.value.filter((slot) => !isSlotAssigned(slot))
)

// ---- Actions ----

function onSlotTap(idx: number) {
  // idx 对应 emptySlots 的下标 → 还原为 formationSlots 的下标
  const slot = emptySlots.value[idx]
  const realIdx = formationSlots.value.indexOf(slot)
  selectedSlotIndex.value = realIdx
  showPlayerDrawer.value = true
}

function onPlayerTap(userId: number) {
  if (!isEditable.value) return
  activePlayerId.value = userId
  showPlayerActions.value = true
}

function onPlayerAction(action: { name: string }, _index: number) {
  if (action.name === '移除球员' && activePlayerId.value !== null) {
    removePlayer(activePlayerId.value)
  }
  activePlayerId.value = null
  showPlayerActions.value = false
}

function onPlayerSelect(player: UserInfo) {
  placePlayer(player, selectedSlotIndex.value)
  selectedSlotIndex.value = null
}

function onAddPlayerSuccess(player: UserInfo) {
  placePlayer(player, selectedSlotIndex.value)
  selectedSlotIndex.value = null
  showPlayerDrawer.value = false
}

async function onSaveDraft() {
  if (pitchPlayers.value.length === 0) {
    toast('请至少安排一名球员')
    return
  }
  const ok = await saveDraft()
  if (ok) toast('草稿已保存')
}

async function onPublish() {
  if (pitchPlayers.value.length === 0) {
    toast('请至少安排一名球员')
    return
  }
  try {
    await showConfirm({
      title: '发布阵容',
      message: '发布后阵容将锁定，球员会收到通知。确定发布吗？',
      confirmText: '发布',
      cancelText: '取消',
    })
  } catch {
    return // cancelled
  }

  const ok = await publishLineup()
  if (ok) toast('阵容已发布！')
}

async function confirmDelete() {
  try {
    await showConfirm({
      title: '删除草稿',
      message: '确定要删除草稿吗？此操作不可撤销。',
      confirmText: '删除',
      cancelText: '取消',
    })
  } catch {
    return
  }
  const ok = await deleteDraft()
  if (ok) toast('草稿已删除')
}

function onSetTabClick(setNumber: number) {
  switchSet(setNumber)
}

// ---- Init ----
onLoad((options) => {
  matchIdRef.value = Number(options?.id || 0)
})

onMounted(async () => {
  await Promise.all([loadAllLineups(), loadAvailablePlayers()])
})
</script>

<template>
  <view class="tactical-board-page">
    <!-- Loading -->
    <wd-loading v-if="loading" custom-class="page-loading" />

    <template v-else>
      <!-- Status bar -->
      <view class="status-bar">
        <text
          v-if="statusBadge.text === '未保存'"
          class="status-unsaved-text"
        >{{ statusBadge.text }}</text>
        <text
          v-else
          class="status-tag"
          :class="statusBadge.type === 'success' ? 'tag-success' : 'tag-warning'"
        >{{ statusBadge.text }}</text>
        <text v-if="creatorNickname" class="status-bar__creator">
          由 {{ creatorNickname }} 创建
        </text>
      </view>

      <!-- Set switching tabs -->
      <view class="set-tabs">
        <view
          v-for="n in 3"
          :key="n"
          class="set-tab"
          :class="{
            'set-tab--active': activeSet === n,
            'set-tab--filled': activeSetNumbers.includes(n),
          }"
          @click="onSetTabClick(n)"
        >
          {{ setLabels[n - 1] }}
          <view
            v-if="activeSetNumbers.includes(n) && !(activeSet === n)"
            class="set-tab__dot"
          />
        </view>
      </view>

      <!-- Editor controls (only in draft mode) -->
      <view v-if="isEditable" class="editor-controls">
        <view class="control-row">
          <wd-button size="small" @click="showFormationPicker = true">
            {{ formation }} · {{ teamSize }}人制
          </wd-button>
          <wd-button v-if="hasLineup" size="small" @click="applyFormation">
            重置位置
          </wd-button>
          <view class="control-spacer"></view>
          <wd-button size="small" custom-class="gradient-btn" @click="showAutoGroupSheet = true">
            智慧分组
          </wd-button>
        </view>
      </view>

      <!-- Pitch -->
      <view class="pitch-area">
        <PitchBoard
          :players="pitchPlayers"
          :interactive="isEditable"
          :slots="emptySlots"
          :assigned-labels="assignedLabels"
          @update-position="updatePlayerPosition"
          @tap="onPlayerTap"
          @slot-tap="onSlotTap"
        />
      </view>

      <!-- Notes -->
      <view v-if="isEditable || notes" class="notes-section">
        <view v-if="isEditable" class="notes-field">
          <text class="notes-label">战术备注</text>
          <wd-textarea
            v-model="notes"
            placeholder="输入战术说明..."
            :maxlength="200"
            custom-class="notes-textarea"
          />
        </view>
        <view v-else-if="notes" class="notes-section__readonly">
          <text>📝 {{ notes }}</text>
        </view>
      </view>

      <!-- Bottom action bar -->
      <view v-if="isEditable" class="bottom-bar">
        <wd-button
          custom-class="bottom-bar__btn"
          size="large"
          plain
          :custom-style="{
            flex: '1',
            background: 'var(--color-bg-subtle)',
            border: '1px solid var(--color-border)',
            color: 'var(--color-text)',
          }"
          :loading="saving"
          @click="onSaveDraft"
        >
          保存草稿
        </wd-button>
        <wd-button
          custom-class="bottom-bar__btn gradient-btn"
          size="large"
          :custom-style="{ flex: '1' }"
          :loading="publishing"
          @click="onPublish"
        >
          发布阵容
        </wd-button>
      </view>
      <view v-else class="bottom-bar bottom-bar--locked">
        <text class="published-tag">✅ 阵容已发布</text>
      </view>
    </template>

    <!-- Formation selector -->
    <FormationSelector
      v-model:show="showFormationPicker"
      v-model="formation"
      v-model:team-size="teamSize"
    />

    <!-- Player list drawer -->
    <PlayerListDrawer
      v-model:show="showPlayerDrawer"
      :players="unplacedPlayers"
      :assigned-ids="assignedUserIds"
      @select="onPlayerSelect"
      @add-player-success="onAddPlayerSuccess"
    />

    <!-- Player action sheet -->
    <wd-action-sheet
      v-model="showPlayerActions"
      :actions="playerActions"
      @select="onPlayerAction"
    />

    <!-- Auto group action sheet -->
    <wd-action-sheet
      v-model="showAutoGroupSheet"
      :actions="autoGroupActions"
      cancel-text="取消"
      title="选择分组方案"
      @select="onAutoGroupSelect"
    />
  </view>
</template>

<style scoped>
.tactical-board-page {
  min-height: 100vh;
  background: var(--color-bg);
  padding-bottom: 160rpx;
}

.status-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
}

.status-bar__creator {
  font-size: 12px;
  color: var(--color-text-muted);
}

.status-unsaved-text {
  font-size: 12px;
  font-weight: 500;
  color: var(--color-text-muted);
}

.status-tag {
  font-size: 12px;
  font-weight: 600;
  padding: 2px 12rpx;
  border-radius: 12rpx;
}

.tag-success {
  background: var(--color-success-soft);
  color: var(--color-success);
}

.tag-warning {
  background: var(--color-warning-soft);
  color: var(--color-warning);
}

/* Set switching tabs */
.set-tabs {
  display: flex;
  gap: 6px;
  padding: 0 16px 12px;
}

.set-tab {
  flex: 1;
  padding: 8px 0;
  border-radius: 10px;
  border: 1.5px solid var(--color-border);
  background: var(--color-bg-card);
  color: var(--color-text-secondary);
  font-size: 13px;
  font-weight: 600;
  text-align: center;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.set-tab--active {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
  color: var(--color-primary);
}

.set-tab--filled:not(.set-tab--active) {
  border-color: var(--color-border);
  color: var(--color-text-secondary);
}

.set-tab__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--color-accent);
}

.editor-controls {
  padding: 0 16px 12px;
}

.control-row {
  display: flex;
  gap: 8px;
  align-items: center;
}

.control-spacer {
  flex: 1;
}

.pitch-area {
  padding: 8px 12px;
}

.notes-section {
  margin: 12px 16px;
  padding: 12px;
  background: var(--color-bg-card);
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-card);
}

.notes-field {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.notes-label {
  font-size: 24rpx;
  color: var(--color-text-secondary);
}

.notes-section__readonly {
  color: var(--color-text-secondary);
  font-size: 13px;
  line-height: 1.5;
}

/* Bottom action bar */
.bottom-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 12px 16px;
  padding-bottom: calc(24px + env(safe-area-inset-bottom));
  background: var(--color-bg-card);
  border-top: 1rpx solid var(--color-border);
  box-shadow: var(--shadow-card);
  display: flex;
  gap: 12px;
  z-index: 100;
}

.bottom-bar--locked {
  justify-content: center;
  align-items: center;
}

.published-tag {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-success);
  background: var(--color-primary-soft);
  padding: 8px 24rpx;
  border-radius: 24rpx;
}
</style>

<style lang="scss">
.page-loading {
  display: flex;
  justify-content: center;
  padding-top: 240rpx;
}

.notes-textarea {
  background: var(--color-bg-input) !important;
  border-radius: 16rpx;
  padding: 16rpx;
}
</style>
