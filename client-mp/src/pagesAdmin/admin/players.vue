<script setup lang="ts">
import { ref, computed } from 'vue'
import { onPullDownRefresh } from '@dcloudio/uni-app'
import { usePlayerManagement } from '@/views/admin/hooks/usePlayerManagement'
import { toast } from '@/utils/feedback'

const {
  players,
  loading,
  showAddDialog,
  addForm,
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
} = usePlayerManagement()

// Position multi-selector for adding player
const showPositionPicker = ref(false)
const selectedPositionsForAdd = ref<string[]>([])
const positionDisplayValue = computed(() => {
  if (selectedPositionsForAdd.value.length === 0) return ''
  return selectedPositionsForAdd.value
    .map((val) => {
      const opt = positionOptions.find((o) => o.value === val)
      return opt ? opt.text.split(' ')[0] : val
    })
    .join(', ')
})

function confirmPositionsForAdd() {
  addForm.value.position = selectedPositionsForAdd.value.join(',')
  showPositionPicker.value = false
}

function handleOpenAddDialog() {
  selectedPositionsForAdd.value = []
  openAddDialog()
}

// Edit Player Ability and Position popup
const showEditAbilityPopup = ref(false)
const editingPlayer = ref<any>(null)
const editingAbilityTier = ref<'A' | 'B' | 'C' | 'D'>('C')
const editingPositions = ref<string[]>([])

function openEditAbilityDialog(player: any) {
  if (!isAdmin.value) return // Only admin can edit
  editingPlayer.value = player
  editingAbilityTier.value = player.ability_tier || 'C'
  editingPositions.value = player.position ? player.position.split(',') : []
  showEditAbilityPopup.value = true
}

async function saveAbilityAndPosition() {
  if (!editingPlayer.value) return
  const posStr = editingPositions.value.join(',')
  await updateAbilityAndPosition(editingPlayer.value.id, editingAbilityTier.value, posStr)
  showEditAbilityPopup.value = false
}

// Role action sheet
const showRoleSheet = ref(false)
const selectedPlayerId = ref(0)

function openRoleSheet(playerId: number) {
  selectedPlayerId.value = playerId
  showRoleSheet.value = true
}

function onRoleSelect(_item: unknown, index: number) {
  showRoleSheet.value = false
  const opt = roleOptions[index]
  if (selectedPlayerId.value && opt) {
    changeRole(selectedPlayerId.value, opt.value)
  }
}

function getRoleBadgeClass(role: string) {
  return {
    admin: 'role-badge-admin',
    captain: 'role-badge-captain',
    editor: 'role-badge-editor',
    member: 'role-badge-member',
    pending: 'role-badge-pending',
  }[role] || 'role-badge-member'
}

function getPositionShort(pos: string): string {
  if (!pos) return '-'
  return pos.split(',').join(' / ')
}

// Jersey number editing
const showJerseyDialog = ref(false)
const editingJerseyPlayer = ref<{ id: number; name: string } | null>(null)
const editingJerseyNumber = ref('')

function openJerseyEdit(player: { id: number; nickname: string; username: string; jersey_number?: number }) {
  if (!canManageJersey.value) return
  editingJerseyPlayer.value = { id: player.id, name: player.nickname || player.username }
  editingJerseyNumber.value = player.jersey_number ? String(player.jersey_number) : ''
  showJerseyDialog.value = true
}

function confirmJerseyEdit() {
  if (!editingJerseyPlayer.value) return
  const num = editingJerseyNumber.value.trim()
  const parsed = num === '' ? null : parseInt(num, 10)
  if (parsed !== null && (isNaN(parsed) || parsed < 0 || parsed > 999)) {
    toast('号码必须在 0-999 之间')
    return
  }
  updateJerseyNumber(editingJerseyPlayer.value.id, parsed)
  showJerseyDialog.value = false
}

onPullDownRefresh(async () => {
  await fetchPlayers()
  uni.stopPullDownRefresh()
})
</script>

<template>
  <view class="player-page">
    <view class="page-content">
      <!-- Header stats -->
      <view class="player-stats-bar glass-card">
        <view class="ps-item">
          <text class="ps-number">{{ players.length }}</text>
          <text class="ps-label">球员总数</text>
        </view>
        <view class="ps-divider"></view>
        <view class="ps-item">
          <text class="ps-number">{{ players.filter(p => p.role === 'admin').length }}</text>
          <text class="ps-label">队长</text>
        </view>
        <view class="ps-divider"></view>
        <view class="ps-item">
          <text class="ps-number">{{ players.filter(p => p.role === 'editor').length }}</text>
          <text class="ps-label">记录员</text>
        </view>
      </view>

      <!-- Player List -->
      <view>
        <view v-if="players.length === 0 && !loading" class="empty-state">
          <wd-icon name="usergroup" size="48px" color="var(--color-text-muted)" />
          <text>暂无球员</text>
        </view>

        <view v-else class="player-list">
          <view
            v-for="player in players"
            :key="player.id"
            class="player-card glass-card"
            :class="{ 'player-card--clickable': isAdmin }"
            @click="openEditAbilityDialog(player)"
          >
            <!-- Jersey number -->
            <view
              class="player-jersey"
              :class="{ 'player-jersey--editable': canManageJersey }"
              @click.stop="openJerseyEdit(player)"
            >
              <text>{{ player.jersey_number ?? '-' }}</text>
            </view>
            <view class="player-avatar">
              <text>{{ (player.nickname || player.username || 'U').charAt(0) }}</text>
            </view>
            <view class="player-info">
              <view class="player-name-row">
                <text class="player-name">{{ player.nickname || player.username }}</text>
                <text v-if="player.ability_tier" class="ability-badge" :class="'ability-badge--' + player.ability_tier">
                  {{ player.ability_tier }} 档
                </text>
                <text class="role-badge" :class="getRoleBadgeClass(player.role)">
                  {{ roleLabels[player.role] || '球员' }}
                </text>
              </view>
              <view class="player-meta">
                <text>@{{ player.username }}</text>
                <text v-if="player.position" class="meta-dot">·</text>
                <text v-if="player.position">{{ getPositionShort(player.position) }}</text>
                <text v-if="player.phone" class="meta-dot">·</text>
                <text v-if="player.phone">{{ player.phone }}</text>
              </view>
            </view>
            <view v-if="isAdmin && player.role === 'pending'" class="player-action" @click.stop="approvePlayer(player.id)">
              <wd-button size="small" plain round @click.stop="approvePlayer(player.id)">通过</wd-button>
            </view>
            <view v-else-if="isAdmin" class="player-action" @click.stop="openRoleSheet(player.id)">
              <wd-icon name="setting" size="18px" color="var(--color-text-muted)" />
            </view>
          </view>
        </view>
      </view>

      <!-- FAB: Add Player -->
      <view v-if="canManage" class="fab-wrap">
        <view class="fab gradient-btn" @click="handleOpenAddDialog">
          <wd-icon name="add" size="24px" color="var(--color-text-inverse)" />
        </view>
      </view>
    </view>

    <!-- Add Player Dialog -->
    <wd-popup v-model="showAddDialog" position="bottom" closable safe-area-inset-bottom custom-class="sheet-popup">
      <scroll-view scroll-y class="sheet-scroll">
        <view class="add-dialog">
          <view class="add-dialog-header">
            <text class="add-dialog-title">添加球员</text>
            <text class="add-dialog-subtitle">默认密码为 123456</text>
          </view>

          <view class="add-form">
            <view class="field-group">
              <text class="field-label">用户名 *</text>
              <view class="custom-field">
                <wd-input
                  v-model="addForm.username"
                  no-border
                  placeholder="登录用户名（至少3个字符）"
                  :maxlength="50"
                  custom-class="inner-input"
                />
              </view>
            </view>

            <view class="field-group">
              <text class="field-label">昵称</text>
              <view class="custom-field">
                <wd-input
                  v-model="addForm.nickname"
                  no-border
                  placeholder="球场上的称呼"
                  :maxlength="50"
                  custom-class="inner-input"
                />
              </view>
            </view>

            <view class="field-group">
              <text class="field-label">手机号</text>
              <view class="custom-field">
                <wd-input
                  v-model="addForm.phone"
                  no-border
                  placeholder="联系电话（选填）"
                  custom-class="inner-input"
                />
              </view>
            </view>

            <view class="field-group">
              <text class="field-label">实力定档</text>
              <wd-radio-group v-model="addForm.ability_tier" inline custom-class="custom-radio-group">
                <wd-radio value="A">A档</wd-radio>
                <wd-radio value="B">B档</wd-radio>
                <wd-radio value="C">C档</wd-radio>
                <wd-radio value="D">D档</wd-radio>
              </wd-radio-group>
            </view>

            <view class="field-group">
              <text class="field-label">位置</text>
              <view class="custom-field picker-field" @click="showPositionPicker = true">
                <text class="picker-value" :class="{ 'picker-placeholder': !positionDisplayValue }">
                  {{ positionDisplayValue || '选择常用位置（可多选）' }}
                </text>
                <wd-icon name="arrow-down" size="14px" color="var(--color-text-muted)" />
              </view>
            </view>

            <wd-button block custom-class="submit-btn gradient-btn" @click="submitAddPlayer">
              ⚽ 添加球员
            </wd-button>
          </view>
        </view>
      </scroll-view>
    </wd-popup>

    <!-- Position Picker (Multi-Select Checkboxes) -->
    <wd-popup v-model="showPositionPicker" position="bottom" closable safe-area-inset-bottom custom-class="sheet-popup">
      <view class="picker-padding">
        <text class="picker-heading">选择位置 (可多选)</text>
        <wd-checkbox-group v-model="selectedPositionsForAdd" custom-class="positions-checkbox-grid">
          <wd-checkbox v-for="opt in positionOptions" :key="opt.value" :value="opt.value">
            {{ opt.text }}
          </wd-checkbox>
        </wd-checkbox-group>
        <wd-button block custom-class="submit-btn gradient-btn" custom-style="margin-top: 20px;" @click="confirmPositionsForAdd">
          确定
        </wd-button>
      </view>
    </wd-popup>

    <!-- Edit Player Ability and Position Popup -->
    <wd-popup v-model="showEditAbilityPopup" position="bottom" closable safe-area-inset-bottom custom-class="sheet-popup">
      <scroll-view scroll-y class="sheet-scroll">
        <view class="add-dialog">
          <view class="add-dialog-header">
            <text class="add-dialog-title">评估能力与位置</text>
            <text class="add-dialog-subtitle">修改球员的实力定档和擅长的场上位置</text>
          </view>

          <view class="add-form">
            <view class="field-group">
              <text class="field-label">球员: {{ editingPlayer?.nickname || editingPlayer?.username }}</text>
            </view>

            <view class="field-group">
              <text class="field-label">实力档位 (能力定档)</text>
              <wd-radio-group v-model="editingAbilityTier" inline custom-class="custom-radio-group">
                <wd-radio value="A">A档 (核心)</wd-radio>
                <wd-radio value="B">B档 (骨干)</wd-radio>
                <wd-radio value="C">C档 (常规)</wd-radio>
                <wd-radio value="D">D档 (娱乐)</wd-radio>
              </wd-radio-group>
            </view>

            <view class="field-group">
              <text class="field-label">擅长位置 (多选)</text>
              <wd-checkbox-group v-model="editingPositions" custom-class="positions-checkbox-grid">
                <wd-checkbox v-for="opt in positionOptions" :key="opt.value" :value="opt.value">
                  {{ opt.text }}
                </wd-checkbox>
              </wd-checkbox-group>
            </view>

            <wd-button block custom-class="submit-btn gradient-btn" @click="saveAbilityAndPosition">
              💾 保存设置
            </wd-button>
          </view>
        </view>
      </scroll-view>
    </wd-popup>

    <!-- Role Action Sheet -->
    <wd-action-sheet
      v-model="showRoleSheet"
      :actions="roleOptions.map(r => ({ name: r.text }))"
      cancel-text="取消"
      @select="onRoleSelect"
    />

    <!-- Jersey Number Dialog -->
    <wd-popup v-model="showJerseyDialog" position="center" custom-class="jersey-popup">
      <view class="jersey-dialog-content">
        <text class="jersey-title">球衣号码 — {{ editingJerseyPlayer?.name || '' }}</text>
        <view class="custom-field">
          <wd-input
            v-model="editingJerseyNumber"
            no-border
            placeholder="输入号码 (0-999)"
            :maxlength="3"
            custom-class="inner-input"
          />
        </view>
        <view class="jersey-actions">
          <wd-button plain custom-style="flex: 1;" @click="showJerseyDialog = false">取消</wd-button>
          <wd-button custom-style="flex: 1;" @click="confirmJerseyEdit">确认</wd-button>
        </view>
      </view>
    </wd-popup>

    <!-- Bottom spacing -->
    <view class="bottom-spacer"></view>
  </view>
</template>

<style scoped>
.player-page {
  min-height: 100vh;
  background: var(--color-bg);
}

.page-content {
  padding: 32rpx 40rpx;
}

/* Stats Bar */
.player-stats-bar {
  display: flex;
  align-items: center;
  padding: 36rpx 32rpx;
  margin-bottom: 32rpx;
}

.ps-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
}

.ps-number {
  font-size: 44rpx;
  font-weight: 800;
  color: var(--color-text);
}

.ps-label {
  font-size: 22rpx;
  color: var(--color-text-muted);
}

.ps-divider {
  width: 2rpx;
  height: 56rpx;
  background: var(--color-divider);
}

/* Player List */
.player-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.player-card {
  display: flex;
  align-items: center;
  gap: 28rpx;
  padding: 32rpx;
}

.player-jersey {
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  background: var(--color-accent-soft);
  color: var(--color-accent);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32rpx;
  font-weight: 800;
  flex-shrink: 0;
}

.player-jersey--editable:active {
  transform: scale(0.95);
  opacity: 0.7;
}

.player-avatar {
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
  background: var(--gradient-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32rpx;
  font-weight: 700;
  color: var(--color-text-inverse);
  flex-shrink: 0;
}

.player-info {
  flex: 1;
  min-width: 0;
}

.player-name-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 8rpx;
}

.player-name {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.role-badge {
  font-size: 20rpx;
  font-weight: 600;
  padding: 4rpx 16rpx;
  border-radius: 20rpx;
  flex-shrink: 0;
}

.role-badge-admin {
  background: var(--color-accent-soft);
  color: var(--color-accent);
}

.role-badge-captain {
  background: var(--color-info-soft);
  color: var(--color-info);
}

.role-badge-editor {
  background: var(--color-primary-soft);
  color: var(--color-primary);
}

.role-badge-pending {
  color: var(--color-warning);
  background: var(--color-warning-soft);
}

.role-badge-member {
  background: var(--color-bg-subtle);
  color: var(--color-text-muted);
}

.player-meta {
  display: flex;
  align-items: center;
  gap: 8rpx;
  font-size: 24rpx;
  color: var(--color-text-muted);
  overflow: hidden;
  white-space: nowrap;
}

.meta-dot {
  color: var(--color-text-muted);
}

.player-action {
  padding: 16rpx;
  border-radius: 16rpx;
}

.player-action:active {
  background: var(--color-bg-input);
}

/* Empty State */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24rpx;
  padding: 120rpx 40rpx;
  color: var(--color-text-muted);
  font-size: 28rpx;
}

/* FAB */
.fab-wrap {
  position: fixed;
  bottom: calc(env(safe-area-inset-bottom) + 60rpx);
  right: 40rpx;
  z-index: 10;
}

.fab {
  width: 112rpx;
  height: 112rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: var(--shadow-primary);
}

.fab:active {
  transform: scale(0.92);
}

/* Add Dialog */
.add-dialog {
  padding: 48rpx 40rpx;
}

.add-dialog-header {
  margin-bottom: 40rpx;
  display: flex;
  flex-direction: column;
}

.add-dialog-title {
  font-size: 36rpx;
  font-weight: 700;
  color: var(--color-text);
  margin-bottom: 8rpx;
}

.add-dialog-subtitle {
  font-size: 24rpx;
  color: var(--color-text-muted);
}

.add-form {
  display: flex;
  flex-direction: column;
  gap: 28rpx;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.field-label {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--color-text-secondary);
  padding-left: 4rpx;
}

.custom-field {
  background: var(--color-bg-input);
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.picker-field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx 28rpx;
}

.picker-value {
  font-size: 28rpx;
  color: var(--color-text);
}

.picker-placeholder {
  color: var(--color-text-muted);
}

.submit-btn {
  margin-top: 16rpx;
}

/* Jersey Dialog */
.jersey-popup {
  width: 600rpx;
  border-radius: var(--radius-lg);
}

.jersey-dialog-content {
  padding: 48rpx;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.jersey-title {
  font-size: 30rpx;
  font-weight: 700;
  color: var(--color-text);
  text-align: center;
}

.jersey-actions {
  display: flex;
  gap: 20rpx;
  margin-top: 8rpx;
}

/* Clickable card */
.player-card--clickable:active {
  background: var(--color-bg-input);
}

/* Ability Badge */
.ability-badge {
  font-size: 20rpx;
  font-weight: 700;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  text-transform: uppercase;
}
.ability-badge--A {
  background: var(--color-danger-soft);
  color: var(--color-danger);
}
.ability-badge--B {
  background: var(--color-accent-soft);
  color: var(--color-accent);
}
.ability-badge--C {
  background: var(--color-primary-soft);
  color: var(--color-primary);
}
.ability-badge--D {
  background: var(--color-bg-subtle);
  color: var(--color-text-muted);
}

.bottom-spacer {
  height: 200rpx;
}
</style>

<style lang="scss">
.sheet-popup {
  background: var(--color-bg-card);
  border-top-left-radius: var(--radius-xl);
  border-top-right-radius: var(--radius-xl);
}

.jersey-popup {
  background: var(--color-bg-card);
}

.sheet-scroll {
  max-height: 80vh;
}

.picker-padding {
  padding: 40rpx 32rpx;
}

.picker-heading {
  display: block;
  margin-bottom: 24rpx;
  font-size: 28rpx;
  font-weight: 600;
  color: var(--color-text);
}

.custom-radio-group {
  padding: 16rpx 24rpx;
  background: var(--color-bg-input);
  border-radius: var(--radius-md);
}

.positions-checkbox-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 20rpx;
  padding: 16rpx 24rpx;
  background: var(--color-bg-input);
  border-radius: var(--radius-md);

  .wd-checkbox {
    width: calc(50% - 10rpx);
  }
}
</style>
