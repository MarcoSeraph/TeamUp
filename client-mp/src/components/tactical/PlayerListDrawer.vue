<script setup lang="ts">
import { ref } from 'vue'
import { toast, toastSuccess } from '@/utils/feedback'
import { resolveAssetUrl } from '@/utils/asset'
import type { UserInfo } from '@/types'

/**
 * 球员列表抽屉（Task 5.3，wot popup 版）。
 * 列出未上场球员供选择，支持新增队外球员（本地模拟 id，与 H5 行为一致）。
 */
defineProps<{
  show: boolean
  players: UserInfo[]
  assignedIds: Set<number>
}>()

const emit = defineEmits<{
  'update:show': [value: boolean]
  select: [player: UserInfo]
  'add-player-success': [player: UserInfo]
}>()

const showAddDialog = ref(false)
const newPlayerName = ref('')
const newPlayerNumber = ref('')

function selectPlayer(player: UserInfo) {
  emit('select', player)
  emit('update:show', false)
}

function handleAddPlayer() {
  const name = newPlayerName.value.trim()
  if (!name) {
    toast('请输入球员姓名')
    return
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
    role: 'member',
  }

  toastSuccess('队外球员添加成功 ⚽')
  emit('add-player-success', mockPlayer)

  newPlayerName.value = ''
  newPlayerNumber.value = ''
  showAddDialog.value = false
}

function cancelAddDialog() {
  newPlayerName.value = ''
  newPlayerNumber.value = ''
  showAddDialog.value = false
}
</script>

<template>
  <wd-popup
    :model-value="show"
    position="bottom"
    closable
    safe-area-inset-bottom
    custom-class="player-drawer-popup"
    @update:model-value="emit('update:show', $event)"
  >
    <view class="player-drawer">
      <!-- Add External Player Button -->
      <view class="player-drawer__actions">
        <wd-button block custom-class="add-ext-btn gradient-btn" @click="showAddDialog = true">
          新增队外球员
        </wd-button>
      </view>

      <scroll-view scroll-y class="player-drawer__scroll">
        <view v-if="players.length === 0" class="player-drawer__empty">
          <text class="empty-emoji">⚽</text>
          <text class="empty-text">没有可选球员</text>
        </view>

        <view
          v-for="player in players"
          :key="player.id"
          class="player-item"
          :class="{ 'player-item--assigned': assignedIds.has(player.id) }"
          @click="selectPlayer(player)"
        >
          <view class="player-item__avatar">
            <image v-if="player.avatar_url" :src="resolveAssetUrl(player.avatar_url)" class="avatar-img" mode="aspectFill" />
            <text v-else class="player-item__avatar-placeholder">
              {{ (player.nickname || player.username).charAt(0).toUpperCase() }}
            </text>
          </view>
          <view class="player-item__info">
            <text class="player-item__name" :class="{ 'text-muted': assignedIds.has(player.id) }">
              {{ player.nickname || player.username }}
            </text>
            <text class="player-item__position">{{ player.position || '-' }}</text>
          </view>
          <text class="player-item__number">{{ player.jersey_number ?? '-' }}</text>
          <view v-if="assignedIds.has(player.id)" class="player-item__badge">
            <text class="assigned-tag">已上场</text>
          </view>
        </view>
      </scroll-view>
    </view>

    <!-- Add External Player Dialog -->
    <wd-popup v-model="showAddDialog" position="center" custom-class="dark-center-popup">
      <view class="add-player-form">
        <text class="add-player-title">新增队外球员</text>
        <view class="custom-field">
          <wd-input
            v-model="newPlayerName"
            no-border
            placeholder="请输入球员姓名"
            custom-class="inner-input"
          />
        </view>
        <view class="custom-field">
          <wd-input
            v-model="newPlayerNumber"
            no-border
            placeholder="球衣号码(可为空)"
            :maxlength="3"
            custom-class="inner-input"
          />
        </view>
        <view class="add-player-actions">
          <wd-button plain custom-style="flex: 1;" @click="cancelAddDialog">取消</wd-button>
          <wd-button custom-style="flex: 1;" @click="handleAddPlayer">确认</wd-button>
        </view>
      </view>
    </wd-popup>
  </wd-popup>
</template>

<style scoped>
.player-drawer {
  padding: 0 0 16px;
}

.player-drawer__actions {
  padding: 12px 20px 4px;
}

.player-drawer__scroll {
  max-height: 50vh;
}

.player-drawer__empty {
  text-align: center;
  padding: 32px 16px;
  color: var(--color-text-muted, #64748B);
  display: flex;
  flex-direction: column;
  align-items: center;
}

.empty-emoji {
  font-size: 32px;
}

.empty-text {
  margin-top: 8px;
  font-size: 14px;
}

.player-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 20px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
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

.avatar-img {
  width: 100%;
  height: 100%;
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
  box-sizing: border-box;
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

.assigned-tag {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 12rpx;
  background: rgba(16, 185, 129, 0.12);
  color: var(--color-success);
}
</style>

<style lang="scss">
.player-drawer-popup {
  background: var(--color-bg-card, #16213E);
  border-top-left-radius: var(--radius-xl);
  border-top-right-radius: var(--radius-xl);
}

.dark-center-popup {
  background: var(--color-bg-card, #16213E);
  border-radius: var(--radius-lg);
  width: 600rpx;
}

.add-player-form {
  padding: 24px 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.add-player-title {
  font-size: 17px;
  font-weight: 700;
  color: var(--color-text);
  text-align: center;
}

.add-player-actions {
  display: flex;
  gap: 20rpx;
  margin-top: 8rpx;
}

.custom-field {
  background: var(--color-bg-input, rgba(255, 255, 255, 0.05));
  border-radius: 16rpx;
  padding: 4rpx 14rpx;
}

.inner-input {
  background: transparent !important;
}

.add-ext-btn {
  margin-bottom: 8px;
}
</style>
