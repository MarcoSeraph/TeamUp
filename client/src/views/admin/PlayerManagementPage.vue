<script setup lang="ts">
import { useRouter } from 'vue-router'
import { usePlayerManagement } from './hooks/usePlayerManagement'

const router = useRouter()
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
  return selectedPositionsForAdd.value.map(val => {
    const opt = positionOptions.find(o => o.value === val)
    return opt ? opt.text.split(' ')[0] : val
  }).join(', ')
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

function onRoleSelect(action: { value: string }) {
  showRoleSheet.value = false
  if (selectedPlayerId.value) {
    changeRole(selectedPlayerId.value, action.value as any)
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
    showToast('号码必须在 0-999 之间')
    return
  }
  updateJerseyNumber(editingJerseyPlayer.value.id, parsed)
  showJerseyDialog.value = false
}

function goBack() {
  router.back()
}
</script>

<script lang="ts">
import { ref, computed } from 'vue'
import { showToast } from 'vant'
export default {}
</script>

<template>
  <div class="player-page">
    <van-nav-bar
      title="球员管理"
      left-arrow
      :border="false"
      class="custom-navbar"
      @click-left="goBack"
    />

    <div class="page-content">
      <!-- Header stats -->
      <div class="player-stats-bar glass-card">
        <div class="ps-item">
          <span class="ps-number">{{ players.length }}</span>
          <span class="ps-label">球员总数</span>
        </div>
        <div class="ps-divider"></div>
        <div class="ps-item">
          <span class="ps-number">{{ players.filter(p => p.role === 'admin').length }}</span>
          <span class="ps-label">队长</span>
        </div>
        <div class="ps-divider"></div>
        <div class="ps-item">
          <span class="ps-number">{{ players.filter(p => p.role === 'editor').length }}</span>
          <span class="ps-label">记录员</span>
        </div>
      </div>

      <!-- Player List -->
      <van-pull-refresh v-model="loading" @refresh="fetchPlayers">
        <div v-if="players.length === 0 && !loading" class="empty-state">
          <van-icon name="friends-o" size="48" color="var(--color-text-muted)" />
          <p>暂无球员</p>
        </div>

        <div v-else class="player-list">
          <div
            v-for="player in players"
            :key="player.id"
            class="player-card glass-card"
            :class="{ 'player-card--clickable': isAdmin }"
            @click="openEditAbilityDialog(player)"
          >
            <!-- Jersey number -->
            <div
              class="player-jersey"
              :class="{ 'player-jersey--editable': canManageJersey }"
              @click.stop="openJerseyEdit(player)"
            >
              {{ player.jersey_number ?? '-' }}
            </div>
            <div class="player-avatar">
              {{ (player.nickname || player.username || 'U').charAt(0) }}
            </div>
            <div class="player-info">
              <div class="player-name-row">
                <span class="player-name">{{ player.nickname || player.username }}</span>
                <span v-if="player.ability_tier" class="ability-badge" :class="'ability-badge--' + player.ability_tier">
                  {{ player.ability_tier }} 档
                </span>
                <span class="role-badge" :class="getRoleBadgeClass(player.role)">
                  {{ roleLabels[player.role] || '球员' }}
                </span>
              </div>
              <div class="player-meta">
                <span>@{{ player.username }}</span>
                <span v-if="player.position" class="meta-dot">·</span>
                <span v-if="player.position">{{ getPositionShort(player.position) }}</span>
                <span v-if="player.phone" class="meta-dot">·</span>
                <span v-if="player.phone">{{ player.phone }}</span>
              </div>
            </div>
            <div v-if="isAdmin && player.role === 'pending'" class="player-action">
              <van-button size="small" type="primary" round plain @click.stop="approvePlayer(player.id)">通过</van-button>
            </div>
            <div v-else-if="isAdmin" class="player-action" @click.stop="openRoleSheet(player.id)">
              <van-icon name="setting-o" size="18" color="var(--color-text-muted)" />
            </div>
          </div>
        </div>
      </van-pull-refresh>

      <!-- FAB: Add Player -->
      <div v-if="canManage" class="fab-wrap">
        <button class="fab gradient-btn" @click="handleOpenAddDialog">
          <van-icon name="plus" size="24" color="#fff" />
        </button>
      </div>
    </div>

    <!-- Add Player Dialog -->
    <van-popup
      v-model:show="showAddDialog"
      position="bottom"
      round
      :style="{ maxHeight: '85vh' }"
      class="dark-popup"
    >
      <div class="add-dialog">
        <div class="add-dialog-header">
          <h3>添加球员</h3>
          <p class="add-dialog-subtitle">默认密码为 123456</p>
        </div>

        <div class="add-form">
          <div class="field-group">
            <label class="field-label">用户名 *</label>
            <van-field
              v-model="addForm.username"
              placeholder="登录用户名（至少3个字符）"
              :border="false"
              class="custom-field"
              maxlength="50"
            />
          </div>

          <div class="field-group">
            <label class="field-label">昵称</label>
            <van-field
              v-model="addForm.nickname"
              placeholder="球场上的称呼"
              :border="false"
              class="custom-field"
              maxlength="50"
            />
          </div>

          <div class="field-group">
            <label class="field-label">手机号</label>
            <van-field
              v-model="addForm.phone"
              placeholder="联系电话（选填）"
              :border="false"
              class="custom-field"
              type="tel"
            />
          </div>

          <div class="field-group">
            <label class="field-label">实力定档</label>
            <van-radio-group v-model="addForm.ability_tier" direction="horizontal" class="custom-radio-group">
              <van-radio name="A" checked-color="var(--color-primary)">A档</van-radio>
              <van-radio name="B" checked-color="var(--color-primary)">B档</van-radio>
              <van-radio name="C" checked-color="var(--color-primary)">C档</van-radio>
              <van-radio name="D" checked-color="var(--color-primary)">D档</van-radio>
            </van-radio-group>
          </div>

          <div class="field-group">
            <label class="field-label">位置</label>
            <van-field
              :model-value="positionDisplayValue"
              placeholder="选择常用位置（可多选）"
              :border="false"
              class="custom-field"
              readonly
              is-link
              @click="showPositionPicker = true"
            />
          </div>

          <van-button
            block
            class="submit-btn gradient-btn"
            :loading="false"
            @click="submitAddPlayer"
          >
            ⚽ 添加球员
          </van-button>
        </div>
      </div>
    </van-popup>

    <!-- Position Picker (Multi-Select Checkboxes) -->
    <van-popup
      v-model:show="showPositionPicker"
      position="bottom"
      round
      class="dark-popup"
      :style="{ maxHeight: '70vh' }"
    >
      <div style="padding: 20px 16px;">
        <h4 style="margin: 0 0 16px; color: var(--color-text)">选择位置 (可多选)</h4>
        <van-checkbox-group v-model="selectedPositionsForAdd">
          <div class="positions-checkbox-grid">
            <van-checkbox 
              v-for="opt in positionOptions" 
              :key="opt.value" 
              :name="opt.value"
              checked-color="var(--color-primary)"
            >
              {{ opt.text }}
            </van-checkbox>
          </div>
        </van-checkbox-group>
        <van-button 
          block 
          class="submit-btn gradient-btn" 
          style="margin-top: 20px; height: 44px;"
          @click="confirmPositionsForAdd"
        >
          确定
        </van-button>
      </div>
    </van-popup>

    <!-- Edit Player Ability and Position Popup -->
    <van-popup
      v-model:show="showEditAbilityPopup"
      position="bottom"
      round
      :style="{ maxHeight: '85vh' }"
      class="dark-popup"
    >
      <div class="add-dialog">
        <div class="add-dialog-header">
          <h3>评估能力与位置</h3>
          <p class="add-dialog-subtitle">修改球员的实力定档和擅长的场上位置</p>
        </div>

        <div class="add-form">
          <div class="field-group">
            <label class="field-label">球员: {{ editingPlayer?.nickname || editingPlayer?.username }}</label>
          </div>

          <div class="field-group">
            <label class="field-label">实力档位 (能力定档)</label>
            <van-radio-group v-model="editingAbilityTier" direction="horizontal" class="custom-radio-group">
              <van-radio name="A" checked-color="var(--color-primary)">A档 (核心)</van-radio>
              <van-radio name="B" checked-color="var(--color-primary)">B档 (骨干)</van-radio>
              <van-radio name="C" checked-color="var(--color-primary)">C档 (常规)</van-radio>
              <van-radio name="D" checked-color="var(--color-primary)">D档 (娱乐)</van-radio>
            </van-radio-group>
          </div>

          <div class="field-group">
            <label class="field-label">擅长位置 (多选)</label>
            <van-checkbox-group v-model="editingPositions">
              <div class="positions-checkbox-grid">
                <van-checkbox 
                  v-for="opt in positionOptions" 
                  :key="opt.value" 
                  :name="opt.value"
                  checked-color="var(--color-primary)"
                >
                  {{ opt.text }}
                </van-checkbox>
              </div>
            </van-checkbox-group>
          </div>

          <van-button
            block
            class="submit-btn gradient-btn"
            @click="saveAbilityAndPosition"
          >
            💾 保存设置
          </van-button>
        </div>
      </div>
    </van-popup>

    <!-- Role Action Sheet -->
    <van-action-sheet
      v-model:show="showRoleSheet"
      :actions="roleOptions.map(r => ({ name: r.text, value: r.value }))"
      cancel-text="取消"
      class="dark-popup"
      @select="onRoleSelect"
    />

    <!-- Jersey Number Dialog -->
    <van-dialog
      v-model:show="showJerseyDialog"
      :title="`球衣号码 — ${editingJerseyPlayer?.name || ''}`"
      show-cancel-button
      @confirm="confirmJerseyEdit"
    >
      <div class="jersey-dialog-content">
        <van-field
          v-model="editingJerseyNumber"
          type="digit"
          placeholder="输入号码 (0-999)"
          maxlength="3"
          :border="false"
          class="custom-field"
        />
      </div>
    </van-dialog>

    <!-- Bottom spacing -->
    <div style="height: 100px"></div>
  </div>
</template>

<style scoped>
.player-page {
  min-height: 100vh;
  background: var(--color-bg);
}

.custom-navbar {
  background: var(--color-bg-card) !important;
}

:deep(.custom-navbar .van-nav-bar__title) {
  color: var(--color-text);
  font-weight: 600;
}

.page-content {
  padding: 16px 20px;
}

/* Stats Bar */
.player-stats-bar {
  display: flex;
  align-items: center;
  padding: 18px 16px;
  margin-bottom: 16px;
}

.ps-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.ps-number {
  font-size: 22px;
  font-weight: 800;
  color: var(--color-text);
}

.ps-label {
  font-size: 11px;
  color: var(--color-text-muted);
}

.ps-divider {
  width: 1px;
  height: 28px;
  background: var(--color-divider);
}

/* Player List */
.player-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.player-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
}

.player-jersey {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(245, 158, 11, 0.12);
  color: var(--color-accent);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: 800;
  flex-shrink: 0;
  transition: all 0.2s;
}

.player-jersey--editable {
  cursor: pointer;
}

.player-jersey--editable:active {
  transform: scale(0.95);
  background: rgba(245, 158, 11, 0.25);
}

.player-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--gradient-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: 700;
  color: #fff;
  flex-shrink: 0;
}

.player-info {
  flex: 1;
  min-width: 0;
}

.player-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.player-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.role-badge {
  font-size: 10px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 10px;
  flex-shrink: 0;
}

.role-badge-admin {
  background: rgba(245, 158, 11, 0.15);
  color: var(--color-accent);
}

.role-badge-captain {
  background: rgba(59, 130, 246, 0.15);
  color: #3B82F6;
}

.role-badge-editor {
  background: rgba(99, 102, 241, 0.1);
  color: #818CF8;
}

.role-badge-pending {
  color: var(--color-warning);
  background: rgba(245, 158, 11, 0.1);
}

.role-badge-member {
  background: rgba(107, 114, 128, 0.12);
  color: var(--color-text-muted);
}

.player-meta {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--color-text-muted);
  overflow: hidden;
  white-space: nowrap;
}

.meta-dot {
  color: var(--color-divider);
}

.player-action {
  padding: 8px;
  cursor: pointer;
  border-radius: 8px;
  transition: background 0.2s;
}

.player-action:active {
  background: var(--color-bg-input);
}

/* Empty State */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 60px 20px;
  color: var(--color-text-muted);
  font-size: 14px;
}

/* FAB */
.fab-wrap {
  position: fixed;
  bottom: 90px;
  right: 20px;
  z-index: 10;
}

.fab {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 20px rgba(16, 185, 129, 0.4);
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
}

.fab:active {
  transform: scale(0.92);
}

/* Add Dialog */
.add-dialog {
  padding: 24px 20px;
}

.add-dialog-header {
  margin-bottom: 20px;
}

.add-dialog-header h3 {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text);
  margin: 0 0 4px;
}

.add-dialog-subtitle {
  font-size: 12px;
  color: var(--color-text-muted);
  margin: 0;
}

.add-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-secondary);
  padding-left: 2px;
}

.custom-field {
  background: var(--color-bg-input) !important;
  border-radius: var(--radius-md) !important;
  overflow: hidden;
}

:deep(.custom-field input) {
  color: var(--color-text) !important;
}

.submit-btn {
  height: 48px !important;
  font-size: 16px !important;
  letter-spacing: 1px;
  margin-top: 8px;
  box-shadow: 0 4px 16px rgba(16, 185, 129, 0.3);
}

/* Jersey Dialog */
.jersey-dialog-content {
  padding: 20px 24px;
}

/* Dark popup */
.dark-popup {
  background: var(--color-bg-card) !important;
}

:deep(.van-picker) {
  background: var(--color-bg-card) !important;
}

:deep(.van-picker__toolbar) {
  background: var(--color-bg-card) !important;
}

:deep(.van-picker-column__item) {
  color: var(--color-text) !important;
}

:deep(.van-picker__confirm) {
  color: var(--color-primary) !important;
}

:deep(.van-picker__cancel) {
  color: var(--color-text-muted) !important;
}

:deep(.van-action-sheet__item) {
  background: var(--color-bg-card) !important;
  color: var(--color-text) !important;
}

:deep(.van-action-sheet__cancel) {
  background: var(--color-bg-card) !important;
  color: var(--color-text-muted) !important;
}

:deep(.van-action-sheet__gap) {
  background: var(--color-bg) !important;
}

/* Clickable card */
.player-card--clickable {
  cursor: pointer;
}
.player-card--clickable:active {
  background: rgba(255, 255, 255, 0.05);
}

/* Ability Badge */
.ability-badge {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
  text-transform: uppercase;
}
.ability-badge--A {
  background: rgba(239, 68, 68, 0.15);
  color: #EF4444;
}
.ability-badge--B {
  background: rgba(245, 158, 11, 0.15);
  color: var(--color-accent);
}
.ability-badge--C {
  background: rgba(16, 185, 129, 0.15);
  color: var(--color-primary);
}
.ability-badge--D {
  background: rgba(107, 114, 128, 0.15);
  color: var(--color-text-muted);
}

.custom-radio-group {
  padding: 8px 12px;
  background: var(--color-bg-input);
  border-radius: var(--radius-md);
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

:deep(.custom-radio-group .van-radio) {
  margin-right: 0px;
}

:deep(.custom-radio-group .van-radio__label) {
  color: var(--color-text) !important;
}

.positions-checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  padding: 8px 12px;
  background: var(--color-bg-input);
  border-radius: var(--radius-md);
}

:deep(.positions-checkbox-grid .van-checkbox__label) {
  color: var(--color-text) !important;
}
</style>
