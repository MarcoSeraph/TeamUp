<template>
  <van-action-sheet
    :show="show"
    title="选择球员"
    :actions="[]"
    @update:show="$emit('update:show', $event)"
    :style="{ maxHeight: '60vh' }"
  >
    <div class="player-drawer">
      <!-- Add External Player Button -->
      <div class="player-drawer__actions">
        <van-button
          block
          type="primary"
          icon="plus"
          size="normal"
          class="gradient-btn add-ext-btn"
          @click="showAddDialog = true"
        >
          新增队外球员
        </van-button>
      </div>

      <div v-if="players.length === 0" class="player-drawer__empty">
        <span style="font-size: 32px;">⚽</span>
        <p>没有可选球员</p>
      </div>

      <div
        v-for="player in players"
        :key="player.id"
        class="player-item"
        :class="{ 'player-item--assigned': assignedIds.has(player.id) }"
        @click="selectPlayer(player)"
      >
        <div class="player-item__avatar">
          <img v-if="player.avatar_url" :src="player.avatar_url" alt="" />
          <span v-else class="player-item__avatar-placeholder">
            {{ (player.nickname || player.username).charAt(0).toUpperCase() }}
          </span>
        </div>
        <div class="player-item__info">
          <span class="player-item__name" :class="{ 'text-muted': assignedIds.has(player.id) }">
            {{ player.nickname || player.username }}
          </span>
          <span class="player-item__position">{{ player.position || '-' }}</span>
        </div>
        <div class="player-item__number">
          {{ player.jersey_number ?? '-' }}
        </div>
        <div v-if="assignedIds.has(player.id)" class="player-item__badge">
          <van-tag type="success">已上场</van-tag>
        </div>
      </div>
    </div>

    <!-- Add External Player Dialog -->
    <van-dialog
      v-model:show="showAddDialog"
      title="新增队外球员"
      show-cancel-button
      :before-close="beforeAddDialogClose"
    >
      <div class="add-player-form">
        <van-field
          v-model="newPlayerName"
          label="姓名"
          placeholder="请输入球员姓名"
          required
          class="custom-field"
        />
        <van-field
          v-model="newPlayerNumber"
          label="球衣号码"
          placeholder="请输入球衣号码(可为空)"
          type="digit"
          maxlength="3"
          class="custom-field"
        />
      </div>
    </van-dialog>
  </van-action-sheet>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { showToast } from 'vant'
import type { UserInfo } from '@/types'

defineProps<{
  show: boolean
  players: UserInfo[]
  assignedIds: Set<number>
}>()

const emit = defineEmits<{
  'update:show': [value: boolean]
  'select': [player: UserInfo]
  'add-player-success': [player: UserInfo]
}>()

const showAddDialog = ref(false)
const newPlayerName = ref('')
const newPlayerNumber = ref('')
const loading = ref(false)

function selectPlayer(player: UserInfo) {
  emit('select', player)
  emit('update:show', false)
}

async function handleAddPlayer(): Promise<boolean> {
  const name = newPlayerName.value.trim()
  if (!name) {
    showToast('请输入球员姓名')
    return false
  }

  const mockId = 900000000 + Math.floor(Math.random() * 99999999)
  const num = newPlayerNumber.value ? parseInt(newPlayerNumber.value, 10) : undefined

  const mockPlayer: UserInfo = {
    id: mockId,
    username: name,
    nickname: name,
    jersey_number: num,
    position: '外援',
    avatar_url: '',
    phone: '',
    role: 'member'
  }

  showToast({ message: '队外球员添加成功 ⚽', type: 'success' })
  emit('add-player-success', mockPlayer)
  
  // Reset form fields
  newPlayerName.value = ''
  newPlayerNumber.value = ''
  return true
}

const beforeAddDialogClose = (action: string) => {
  if (action === 'confirm') {
    return handleAddPlayer()
  }
  // Clear fields on cancel
  if (action === 'cancel') {
    newPlayerName.value = ''
    newPlayerNumber.value = ''
  }
  return true
}
</script>

<style scoped>
.player-drawer {
  padding: 0 0 16px;
  max-height: 50vh;
  overflow-y: auto;
}

.player-drawer__actions {
  padding: 12px 20px 4px;
}

.add-ext-btn {
  margin-bottom: 8px;
  height: 40px !important;
  font-size: 14px !important;
}

.add-player-form {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  background: var(--color-bg-card);
}

.custom-field {
  background: var(--color-bg-input, rgba(255, 255, 255, 0.05)) !important;
  border-radius: 8px !important;
  overflow: hidden;
}

:deep(.custom-field input) {
  color: var(--color-text, #E2E8F0) !important;
}

:deep(.custom-field .van-field__label) {
  color: var(--color-text-secondary, #94A3B8) !important;
}

.player-drawer__empty {
  text-align: center;
  padding: 32px 16px;
  color: var(--color-text-muted, #64748B);
}

.player-drawer__empty p {
  margin: 8px 0 0;
  font-size: 14px;
}

.player-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  cursor: pointer;
  transition: background 0.15s;
}

.player-item:active {
  background: rgba(255, 255, 255, 0.05);
}

.player-item--assigned {
  opacity: 0.5;
}

.player-item__avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
}

.player-item__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.player-item__avatar-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-primary, #10B981);
  color: #fff;
  font-weight: 600;
  font-size: 14px;
}

.player-item__info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.player-item__name {
  font-size: 15px;
  font-weight: 500;
  color: var(--color-text, #E2E8F0);
}

.player-item__name.text-muted {
  color: var(--color-text-muted, #64748B);
}

.player-item__position {
  font-size: 12px;
  color: var(--color-text-secondary, #94A3B8);
}

.player-item__number {
  font-size: 16px;
  font-weight: 700;
  color: var(--color-accent, #F59E0B);
  min-width: 24px;
  text-align: center;
}
</style>
