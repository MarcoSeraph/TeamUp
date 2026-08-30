<template>
  <div class="tactical-board-page">
    <!-- Navbar -->
    <van-nav-bar
      title="战术板"
      left-text="返回"
      left-arrow
      @click-left="goBack"
    >
      <template #right>
        <van-button
          v-if="isEditable && hasLineup"
          size="small"
          type="default"
          @click="confirmDelete"
          style="margin-right: 8px;"
        >
          删除草稿
        </van-button>
      </template>
    </van-nav-bar>

    <!-- Loading -->
    <van-loading v-if="loading" class="page-loading" size="32" />

    <template v-else>
      <!-- Status bar -->
      <div class="status-bar">
        <span v-if="statusBadge.text === '未保存'" class="status-unsaved-text">
          {{ statusBadge.text }}
        </span>
        <van-tag v-else :type="statusBadge.type" size="medium">
          {{ statusBadge.text }}
        </van-tag>
        <span v-if="creatorNickname" class="status-bar__creator">
          由 {{ creatorNickname }} 创建
        </span>
      </div>

      <!-- Set switching tabs -->
      <div class="set-tabs">
        <button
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
          <span v-if="activeSetNumbers.includes(n) && !(activeSet === n)" class="set-tab__dot" />
        </button>
      </div>

      <!-- Editor controls (only in draft mode) -->
      <div v-if="isEditable" class="editor-controls">
        <div class="control-row" style="justify-content: space-between; align-items: center; width: 100%;">
          <div style="display: flex; gap: 8px;">
            <van-button
              size="small"
              icon="setting-o"
              @click="showFormationPicker = true"
            >
              {{ formation }} · {{ teamSize }}人制
            </van-button>
            <van-button
              v-if="hasLineup"
              size="small"
              icon="orders-o"
              @click="applyFormation"
            >
              重置位置
            </van-button>
          </div>
          <van-button
            size="small"
            icon="gem-o"
            type="primary"
            class="gradient-btn"
            style="border: none;"
            @click="showAutoGroupSheet = true"
          >
            智慧分组
          </van-button>
        </div>
      </div>

      <!-- Pitch -->
      <div class="pitch-area" ref="pitchEl">
        <FootballPitch :interactive="isEditable" ref="pitchRef">
          <template #slots>
            <!-- Empty formation slot indicators (only when editing and no player assigned) -->
            <div
              v-for="(slot, idx) in formationSlots"
              :key="'slot-' + idx"
              v-show="isEditable && !isSlotAssigned(idx)"
              class="slot-indicator"
              :style="slotStyle(slot)"
              @click.stop="onSlotTap(idx)"
            >
              <span class="slot-indicator__label">{{ slot.label }}</span>
              <van-icon name="add" size="14" />
            </div>
          </template>

          <template #players>
            <!-- Player circles -->
            <PlayerCircle
              v-for="player in pitchPlayers"
              :key="player.user_id"
              :user-id="player.user_id"
              :jersey-number="player.jersey_number"
              :position-label="player.position_label"
              :username="player.username"
              :nickname="player.nickname"
              :pos-x="player.pos_x"
              :pos-y="player.pos_y"
              :draggable="isEditable"
              :show-name="true"
              @update-position="updatePlayerPosition"
              @tap="onPlayerTap"
            />
          </template>
        </FootballPitch>
      </div>

      <!-- Notes -->
      <div v-if="isEditable || notes" class="notes-section">
        <van-field
          v-if="isEditable"
          v-model="notes"
          label="战术备注"
          placeholder="输入战术说明..."
          type="textarea"
          rows="2"
          autosize
        />
        <div v-else-if="notes" class="notes-section__readonly">
          📝 {{ notes }}
        </div>
      </div>

      <!-- Bottom action bar -->
      <div v-if="isEditable" class="bottom-bar">
        <van-button
          class="bottom-bar__btn"
          type="default"
          size="large"
          :loading="saving"
          @click="onSaveDraft"
        >
          保存草稿
        </van-button>
        <van-button
          class="bottom-bar__btn bottom-bar__btn--primary"
          type="primary"
          size="large"
          :loading="publishing"
          @click="onPublish"
        >
          发布阵容
        </van-button>
      </div>
      <div v-else class="bottom-bar bottom-bar--locked">
        <van-tag type="success" size="large">✅ 阵容已发布</van-tag>
      </div>
    </template>

    <!-- Formation selector -->
    <FormationSelector
      v-model:show="showFormationPicker"
      v-model="formation"
      v-model:teamSize="teamSize"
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
    <van-action-sheet
      v-model:show="showPlayerActions"
      :actions="playerActions"
      @select="onPlayerAction"
    />

    <!-- Auto group action sheet -->
    <van-action-sheet
      v-model:show="showAutoGroupSheet"
      :actions="autoGroupActions"
      cancel-text="取消"
      title="选择分组方案"
      class="dark-popup"
      @select="onAutoGroupSelect"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast, showDialog } from 'vant'
import FootballPitch from '@/components/tactical/FootballPitch.vue'
import PlayerCircle from '@/components/tactical/PlayerCircle.vue'
import FormationSelector from '@/components/tactical/FormationSelector.vue'
import PlayerListDrawer from '@/components/tactical/PlayerListDrawer.vue'
import { useTacticalBoard } from './hooks/useTacticalBoard'
import type { UserInfo } from '@/types'
import type { FormationSlot } from './data/formationPresets'

const route = useRoute()
const router = useRouter()
const matchId = Number(route.params.id)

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
} = useTacticalBoard(matchId)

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

async function onAutoGroupSelect(action: { name: string; value: number }) {
  showAutoGroupSheet.value = false
  const ok = await autoGroup(action.value)
  if (ok) {
    showToast({ message: '分组生成成功 ⚽', type: 'success' })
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

const playerActions = computed(() => [
  { name: '移除球员', color: '#EF4444' },
  { name: '取消', color: '#94A3B8' },
])

// ---- Slot helpers ----

function isSlotAssigned(idx: number): boolean {
  const slot = formationSlots.value[idx]
  if (!slot) return true
  // Match by position label: when a player is placed via a slot,
  // they keep the slot's label even after being dragged, preventing duplicates.
  return pitchPlayers.value.some(p => p.position_label === slot.label)
}

function slotStyle(slot: FormationSlot) {
  return {
    left: `${slot.posX}%`,
    top: `${((15 + slot.posY) / 130) * 100}%`,
  }
}

// ---- Actions ----

function onSlotTap(idx: number) {
  selectedSlotIndex.value = idx
  showPlayerDrawer.value = true
}

function onPlayerTap(userId: number) {
  if (!isEditable.value) return
  activePlayerId.value = userId
  showPlayerActions.value = true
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

function onPlayerAction(action: { name: string }) {
  if (action.name === '移除球员' && activePlayerId.value !== null) {
    removePlayer(activePlayerId.value)
  }
  activePlayerId.value = null
  showPlayerActions.value = false
}

async function onSaveDraft() {
  if (pitchPlayers.value.length === 0) {
    showToast('请至少安排一名球员')
    return
  }
  const ok = await saveDraft()
  if (ok) showToast('草稿已保存')
}

async function onPublish() {
  if (pitchPlayers.value.length === 0) {
    showToast('请至少安排一名球员')
    return
  }
  try {
    await showDialog({
      title: '发布阵容',
      message: '发布后阵容将锁定，球员会收到通知。确定发布吗？',
      showCancelButton: true,
    })
  } catch {
    return // cancelled
  }

  const ok = await publishLineup()
  if (ok) showToast('阵容已发布！')
}

async function confirmDelete() {
  try {
    await showDialog({
      title: '删除草稿',
      message: '确定要删除草稿吗？此操作不可撤销。',
      showCancelButton: true,
    })
  } catch {
    return
  }
  const ok = await deleteDraft()
  if (ok) showToast('草稿已删除')
}

function goBack() {
  router.back()
}

// ---- Set switching ----

function onSetTabClick(setNumber: number) {
  switchSet(setNumber)
}

// ---- Init ----
onMounted(async () => {
  await Promise.all([loadAllLineups(), loadAvailablePlayers()])
})

// Reload when match changes
watch(() => route.params.id, (newId) => {
  if (newId) {
    loadAllLineups()
    loadAvailablePlayers()
  }
})
</script>

<style scoped>
.tactical-board-page {
  min-height: 100vh;
  background: var(--color-bg, #1A1A2E);
  padding-bottom: 80px;
}

.page-loading {
  display: flex;
  justify-content: center;
  padding-top: 120px;
}

.status-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
}

.status-bar__creator {
  font-size: 12px;
  color: var(--color-text-muted, #64748B);
}

.status-unsaved-text {
  font-size: 12px;
  font-weight: 500;
  color: var(--color-text-muted, #64748B);
  padding: 2px 0;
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
  border: 1.5px solid var(--color-border, rgba(255,255,255,0.08));
  background: transparent;
  color: var(--color-text-muted, #64748B);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.set-tab--active {
  border-color: var(--color-primary, #10B981);
  background: rgba(16, 185, 129, 0.1);
  color: var(--color-primary, #10B981);
}

.set-tab--filled {
  border-color: rgba(255, 255, 255, 0.15);
  color: var(--color-text-secondary, #94A3B8);
}

.set-tab__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--color-accent, #F59E0B);
}

.editor-controls {
  padding: 0 16px 12px;
}

.control-row {
  display: flex;
  gap: 8px;
}

.pitch-area {
  padding: 8px 12px;
}

/* Slot indicators */
.slot-indicator {
  position: absolute;
  transform: translate(-50%, -50%);
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 2px dashed rgba(255, 255, 255, 0.25);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 1;
  transition: all 0.2s ease;
  backdrop-filter: blur(4px);
}

.slot-indicator:active {
  border-color: var(--color-primary, #10B981);
  background: rgba(16, 185, 129, 0.15);
  transform: translate(-50%, -50%) scale(1.15);
}

.slot-indicator__label {
  font-size: 9px;
  color: rgba(255, 255, 255, 0.5);
  font-weight: 600;
  margin-top: -2px;
}

.notes-section {
  padding: 12px 16px;
}

.notes-section__readonly {
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: var(--radius-md, 12px);
  color: var(--color-text-secondary, #94A3B8);
  font-size: 13px;
  line-height: 1.5;
}

/* Bottom action bar */
.bottom-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 12px 16px 24px;
  background: linear-gradient(transparent, var(--color-bg, #1A1A2E) 30%);
  display: flex;
  gap: 12px;
  z-index: 100;
}

.bottom-bar--locked {
  justify-content: center;
}

.bottom-bar__btn {
  flex: 1;
  border-radius: var(--radius-md, 12px);
}

.bottom-bar__btn--primary {
  background: var(--gradient-primary);
  border: none;
}
</style>
