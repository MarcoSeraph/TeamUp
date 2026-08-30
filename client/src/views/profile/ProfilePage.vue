<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { showDialog, showToast } from 'vant'
import { useUserStore } from '@/stores/user'
import { get, put, post } from '@/utils/request'
import PlayerStatsDetail from '@/components/PlayerStatsDetail.vue'

const router = useRouter()
const userStore = useUserStore()

const totalPlayed = ref(0)
const totalGoals = ref(0)
const totalAssists = ref(0)

// Stats detail popup
const showStatsDetail = ref(false)

function getPositionLabel(pos: string): string {
  const map: Record<string, string> = {
    ST: '前锋',
    LW: '左边锋',
    RW: '右边锋',
    CAM: '前腰',
    CM: '中前卫',
    CDM: '后腰',
    CB: '中后卫',
    LB: '左后卫',
    RB: '右后卫',
    GK: '守门员',
  }
  return map[pos] || pos || '未设置'
}

function getPositionEmoji(pos: string): string {
  const map: Record<string, string> = {
    ST: '⚡',
    LW: '⚡',
    RW: '⚡',
    CAM: '🎯',
    CM: '🎯',
    CDM: '🎯',
    CB: '🛡️',
    LB: '🛡️',
    RB: '🛡️',
    GK: '🧤',
  }
  return map[pos] || '⚽'
}

async function loadStats() {
  try {
    await userStore.fetchProfile()
    // Fetch real stats from API
    const res = await get<any>(`/stats/player/${userStore.userInfo.id}/summary`)
    totalPlayed.value = res.data.total_played || 0
    totalGoals.value = res.data.total_goals || 0
    totalAssists.value = res.data.total_assists || 0
  } catch {
    // ignore
  }
}

async function handleLogout() {
  try {
    await showDialog({
      title: '确认退出',
      message: '确定要退出登录吗？',
      confirmButtonText: '退出',
      confirmButtonColor: 'var(--color-danger)',
      cancelButtonText: '取消',
      showCancelButton: true,
    })
    userStore.logout()
    showToast({ message: '已退出登录', position: 'top' })
    router.replace('/login')
  } catch {
    // cancelled
  }
}

onMounted(() => {
  loadStats()
})

// ---- Edit Profile state & logic ----
const showEditPopup = ref(false)
const editNickname = ref('')
const editPhone = ref('')
const editPosition = ref('')
const showPositionPickerEdit = ref(false)
const fileInputRef = ref<HTMLInputElement | null>(null)
const uploadLoading = ref(false)
const editAvatarUrl = ref('')
const saveLoading = ref(false)

// Change password state
const showChangePassword = ref(false)
const oldPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')

const positionOptions = [
  { text: '前锋 (ST)', value: 'ST' },
  { text: '左边锋 (LW)', value: 'LW' },
  { text: '右边锋 (RW)', value: 'RW' },
  { text: '前腰 (CAM)', value: 'CAM' },
  { text: '中前卫 (CM)', value: 'CM' },
  { text: '后腰 (CDM)', value: 'CDM' },
  { text: '中后卫 (CB)', value: 'CB' },
  { text: '左后卫 (LB)', value: 'LB' },
  { text: '右后卫 (RB)', value: 'RB' },
  { text: '守门员 (GK)', value: 'GK' },
]

function onPositionConfirmEdit({ selectedValues }: { selectedValues: string[] }) {
  if (selectedValues && selectedValues[0]) {
    editPosition.value = selectedValues[0]
  }
  showPositionPickerEdit.value = false
}

function openEditProfile() {
  editNickname.value = userStore.userInfo.nickname || ''
  editPhone.value = userStore.userInfo.phone || ''
  editPosition.value = userStore.userInfo.position || ''
  editAvatarUrl.value = userStore.userInfo.avatar_url || ''
  showChangePassword.value = false
  oldPassword.value = ''
  newPassword.value = ''
  confirmPassword.value = ''
  showEditPopup.value = true
}

function triggerFileInput() {
  fileInputRef.value?.click()
}

async function onAvatarFileChange(e: Event) {
  const files = (e.target as HTMLInputElement).files
  if (!files || files.length === 0) return
  const file = files[0]

  if (!file.type.startsWith('image/')) {
    showToast('请选择有效的图片文件')
    return
  }
  if (file.size > 2 * 1024 * 1024) {
    showToast('图片大小不能超过 2MB')
    return
  }

  const reader = new FileReader()
  reader.onload = async () => {
    const base64 = reader.result as string
    uploadLoading.value = true
    try {
      const res = await post<{ avatar_url: string }>('/auth/upload-avatar', { image: base64 })
      editAvatarUrl.value = res.data.avatar_url
      showToast({ message: '头像上传成功', type: 'success' })
      await userStore.fetchProfile()
    } catch {
      // error toast is handled by request interceptor
    } finally {
      uploadLoading.value = false
    }
  }
  reader.readAsDataURL(file)
}

async function handleSaveProfile() {
  if (!editNickname.value.trim()) {
    showToast('请输入昵称')
    return
  }

  saveLoading.value = true
  try {
    // 1. Update Profile (nickname, phone, position)
    await put('/auth/update-profile', {
      nickname: editNickname.value.trim(),
      phone: editPhone.value.trim(),
      position: editPosition.value,
    })

    // 2. Change Password if filled
    if (showChangePassword.value && (oldPassword.value || newPassword.value || confirmPassword.value)) {
      if (!oldPassword.value || !newPassword.value) {
        showToast('原密码和新密码均不能为空')
        saveLoading.value = false
        return
      }
      if (newPassword.value.length < 6) {
        showToast('新密码长度至少为 6 位')
        saveLoading.value = false
        return
      }
      if (newPassword.value !== confirmPassword.value) {
        showToast('两次输入的新密码不一致')
        saveLoading.value = false
        return
      }
      await put('/auth/change-password', {
        oldPassword: oldPassword.value,
        newPassword: newPassword.value,
      })
    }

    showToast({ message: '个人信息更新成功 ⚽', type: 'success', position: 'top' })
    await userStore.fetchProfile()
    showEditPopup.value = false
  } catch {
    // handled
  } finally {
    saveLoading.value = false
  }
}
</script>

<template>
  <div class="profile-page">
    <!-- Header -->
    <div class="profile-header">
      <div class="header-bg-shape"></div>
      <div class="header-bg-shape-2"></div>

      <div class="header-content">
        <div class="avatar-section">
          <div class="avatar-outer">
            <div class="avatar-ring">
              <div class="avatar-inner">
                <img v-if="userStore.userInfo.avatar_url" :src="userStore.userInfo.avatar_url" class="avatar-img" />
                <span v-else>{{ (userStore.userInfo.nickname || 'U').charAt(0) }}</span>
              </div>
            </div>
          </div>
          <div class="user-primary">
            <h1 class="user-nickname">{{ userStore.userInfo.nickname || '球友' }}</h1>
            <p class="user-username">@{{ userStore.userInfo.username || 'user' }}</p>
          </div>
        </div>

        <!-- Hide position badge in top-right as requested -->
      </div>
    </div>

    <!-- Stats -->
    <div class="stats-row">
      <div class="stat-item glass-card">
        <span class="stat-number">{{ totalPlayed }}</span>
        <span class="stat-desc">参与场次</span>
      </div>
      <div class="stat-divider"></div>
      <div class="stat-item glass-card clickable-stat" @click="showStatsDetail = true">
        <span class="stat-number goal-color">⚽ {{ totalGoals }}</span>
        <span class="stat-desc">进球 <van-icon name="arrow" size="10" color="var(--color-text-muted)" /></span>
      </div>
      <div class="stat-divider"></div>
      <div class="stat-item glass-card clickable-stat" @click="showStatsDetail = true">
        <span class="stat-number assist-color">🎯 {{ totalAssists }}</span>
        <span class="stat-desc">助攻 <van-icon name="arrow" size="10" color="var(--color-text-muted)" /></span>
      </div>
    </div>

    <!-- Info Card -->
    <div class="info-section glass-card">
      <div class="info-title">
        <van-icon name="idcard" size="18" color="var(--color-primary)" />
        <span>个人信息</span>
      </div>

      <div class="info-list">
        <div class="info-item">
          <span class="info-label">昵称</span>
          <span class="info-value">{{ userStore.userInfo.nickname || '-' }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">用户名</span>
          <span class="info-value">{{ userStore.userInfo.username || '-' }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">位置</span>
          <span class="info-value">
            {{ getPositionEmoji(userStore.userInfo.position) }}
            {{ getPositionLabel(userStore.userInfo.position) }}
          </span>
        </div>
        <div class="info-item">
          <span class="info-label">手机</span>
          <span class="info-value">{{ userStore.userInfo.phone || '未绑定' }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">角色</span>
          <span class="info-value">
            {{ userStore.userInfo.role === 'admin' ? '管理员' : (userStore.userInfo.role === 'editor' ? '记录员' : '成员') }}
          </span>
        </div>
      </div>
    </div>

    <!-- Menu -->
    <div class="menu-section">
      <div class="menu-item glass-card" @click="openEditProfile">
        <div class="menu-icon-wrap" style="background: rgba(16, 185, 129, 0.12)">
          <van-icon name="edit" size="20" color="var(--color-primary)" />
        </div>
        <span class="menu-text">编辑资料</span>
        <van-icon name="arrow" size="16" color="var(--color-text-muted)" />
      </div>

      <!-- Player Management for captains (admins) and delegated recorders (editors) -->
      <div
        v-if="userStore.userInfo.role === 'admin' || userStore.userInfo.role === 'editor'"
        class="menu-item glass-card"
        @click="router.push('/admin/players')"
      >
        <div class="menu-icon-wrap" style="background: rgba(16, 185, 129, 0.12)">
          <van-icon name="friends-o" size="20" color="var(--color-primary)" />
        </div>
        <span class="menu-text">球员管理</span>
        <van-icon name="arrow" size="16" color="var(--color-text-muted)" />
      </div>

      <!-- Uniform Statistics for admins and editors -->
      <div
        v-if="userStore.userInfo.role === 'admin' || userStore.userInfo.role === 'editor'"
        class="menu-item glass-card"
        @click="router.push('/admin/uniform')"
      >
        <div class="menu-icon-wrap" style="background: rgba(14, 165, 233, 0.12)">
          <van-icon name="chart-trending-o" size="20" color="#0EA5E9" />
        </div>
        <span class="menu-text">队服与体能统计</span>
        <van-icon name="arrow" size="16" color="var(--color-text-muted)" />
      </div>

      <div class="menu-item glass-card" @click="showToast('敬请期待')">
        <div class="menu-icon-wrap" style="background: rgba(245, 158, 11, 0.12)">
          <van-icon name="orders-o" size="20" color="var(--color-accent)" />
        </div>
        <span class="menu-text">我的比赛记录</span>
        <van-icon name="arrow" size="16" color="var(--color-text-muted)" />
      </div>

      <div class="menu-item glass-card" @click="showToast('敬请期待')">
        <div class="menu-icon-wrap" style="background: rgba(99, 102, 241, 0.12)">
          <van-icon name="info-o" size="20" color="#818CF8" />
        </div>
        <span class="menu-text">关于 TeamUp</span>
        <van-icon name="arrow" size="16" color="var(--color-text-muted)" />
      </div>

      <div class="menu-item glass-card logout-item" @click="handleLogout">
        <div class="menu-icon-wrap" style="background: rgba(239, 68, 68, 0.12)">
          <van-icon name="revoke" size="20" color="var(--color-danger)" />
        </div>
        <span class="menu-text" style="color: var(--color-danger)">退出登录</span>
        <van-icon name="arrow" size="16" color="var(--color-text-muted)" />
      </div>
    </div>

    <!-- Footer -->
    <div class="profile-footer">
      <p>TeamUp v1.0.0</p>
      <p>让踢球更简单 ⚽</p>
    </div>

    <!-- Bottom padding -->
    <div style="height: 80px"></div>

    <!-- Player Stats Detail Popup -->
    <PlayerStatsDetail
      v-model:show="showStatsDetail"
      :user-id="userStore.userInfo.id"
      :nickname="userStore.userInfo.nickname || '球友'"
    />

    <!-- Edit Profile Popup -->
    <van-popup
      v-model:show="showEditPopup"
      position="bottom"
      round
      class="dark-popup"
      :style="{ height: '80%' }"
    >
      <div class="edit-popup-content">
        <div class="popup-header">
          <h2>编辑资料</h2>
          <van-icon name="cross" size="20" @click="showEditPopup = false" />
        </div>

        <div class="popup-body">
          <!-- Avatar section inside popup -->
          <div class="edit-avatar-section">
            <div class="avatar-ring large-avatar-ring" @click="triggerFileInput" style="cursor: pointer;">
              <div class="avatar-inner">
                <img v-if="editAvatarUrl" :src="editAvatarUrl" class="avatar-img" />
                <span v-else>{{ (editNickname || 'U').charAt(0) }}</span>
                <div class="avatar-edit-overlay">
                  <van-icon name="photograph" size="18" color="#fff" />
                </div>
              </div>
            </div>
            <input
              type="file"
              ref="fileInputRef"
              style="display: none"
              accept="image/*"
              @change="onAvatarFileChange"
            />
          </div>

          <!-- Basic info fields -->
          <div class="edit-form-group">
            <div class="field-group">
              <label class="field-label">昵称</label>
              <van-field
                v-model="editNickname"
                placeholder="请输入昵称"
                :border="false"
                class="custom-field"
              >
                <template #left-icon>
                  <van-icon name="user-o" class="field-icon" />
                </template>
              </van-field>
            </div>

            <div class="field-group">
              <label class="field-label">手机号</label>
              <van-field
                v-model="editPhone"
                placeholder="请输入手机号"
                :border="false"
                class="custom-field"
              >
                <template #left-icon>
                  <van-icon name="phone-o" class="field-icon" />
                </template>
              </van-field>
            </div>

            <div class="field-group">
              <label class="field-label">场上位置</label>
              <van-field
                :model-value="editPosition ? getPositionLabel(editPosition) : ''"
                placeholder="请选择位置"
                :border="false"
                class="custom-field"
                readonly
                is-link
                @click="showPositionPickerEdit = true"
              >
                <template #left-icon>
                  <van-icon name="aim" class="field-icon" />
                </template>
              </van-field>
            </div>
          </div>

          <!-- Change password collapsible section -->
          <div class="password-toggle-row" @click="showChangePassword = !showChangePassword">
            <div class="password-toggle-title">
              <van-icon name="lock" size="16" color="var(--color-accent)" />
              <span>修改登录密码</span>
            </div>
            <van-icon :name="showChangePassword ? 'arrow-up' : 'arrow-down'" size="14" color="var(--color-text-muted)" />
          </div>

          <div v-if="showChangePassword" class="password-form-group">
            <div class="field-group">
              <label class="field-label">原密码</label>
              <van-field
                v-model="oldPassword"
                type="password"
                placeholder="请输入当前密码"
                :border="false"
                class="custom-field"
              >
                <template #left-icon>
                  <van-icon name="shield-o" class="field-icon" />
                </template>
              </van-field>
            </div>

            <div class="field-group">
              <label class="field-label">新密码</label>
              <van-field
                v-model="newPassword"
                type="password"
                placeholder="密码至少为 6 位"
                :border="false"
                class="custom-field"
              >
                <template #left-icon>
                  <van-icon name="closed-eye" class="field-icon" />
                </template>
              </van-field>
            </div>

            <div class="field-group">
              <label class="field-label">确认新密码</label>
              <van-field
                v-model="confirmPassword"
                type="password"
                placeholder="请再次输入新密码"
                :border="false"
                class="custom-field"
              >
                <template #left-icon>
                  <van-icon name="closed-eye" class="field-icon" />
                </template>
              </van-field>
            </div>
          </div>
        </div>

        <div class="popup-footer">
          <van-button block class="save-btn gradient-btn" :loading="saveLoading" @click="handleSaveProfile">
            保 存
          </van-button>
        </div>
      </div>
    </van-popup>

    <!-- Position Picker for Edit -->
    <van-popup
      v-model:show="showPositionPickerEdit"
      position="bottom"
      round
      class="dark-popup"
    >
      <van-picker
        :columns="positionOptions"
        @confirm="onPositionConfirmEdit"
        @cancel="showPositionPickerEdit = false"
        confirm-button-text="确认"
        cancel-button-text="取消"
      />
    </van-popup>
  </div>
</template>

<style scoped>
.profile-page {
  min-height: 100vh;
  background: var(--color-bg);
}

/* Header */
.profile-header {
  position: relative;
  padding: 24px 20px 32px;
  padding-top: calc(env(safe-area-inset-top) + 24px);
  overflow: hidden;
}

.header-bg-shape {
  position: absolute;
  top: -80px;
  left: -60px;
  width: 250px;
  height: 250px;
  background: var(--color-primary);
  border-radius: 50%;
  opacity: 0.06;
  filter: blur(60px);
}

.header-bg-shape-2 {
  position: absolute;
  top: -20px;
  right: -40px;
  width: 180px;
  height: 180px;
  background: var(--color-accent);
  border-radius: 50%;
  opacity: 0.05;
  filter: blur(50px);
}

.header-content {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.avatar-section {
  display: flex;
  align-items: center;
  gap: 16px;
}

.avatar-outer {
  position: relative;
}

.avatar-ring {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  padding: 3px;
  background: var(--gradient-primary);
  box-shadow: 0 4px 20px rgba(16, 185, 129, 0.3);
}

.avatar-inner {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: var(--color-bg-card);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28px;
  font-weight: 800;
  color: var(--color-primary);
}

.user-primary {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.user-nickname {
  font-size: 22px;
  font-weight: 800;
  color: var(--color-text);
}

.user-username {
  font-size: 14px;
  color: var(--color-text-muted);
}

.position-badge-wrap {
  padding-top: 4px;
}

.position-badge {
  font-size: 12px;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: 20px;
  background: rgba(16, 185, 129, 0.12);
  color: var(--color-primary);
  white-space: nowrap;
}

/* Stats */
.stats-row {
  display: flex;
  align-items: stretch;
  margin: 0 20px 20px;
  padding: 20px 16px;
  background: var(--glass-bg);
  backdrop-filter: blur(20px);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--glass-shadow);
}

.stat-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
}

.stat-divider {
  width: 1px;
  background: var(--color-divider);
  margin: 4px 0;
}

.stat-number {
  font-size: 20px;
  font-weight: 700;
  color: var(--color-text);
}

.stat-desc {
  font-size: 11px;
  color: var(--color-text-muted);
}

.clickable-stat {
  cursor: pointer;
  transition: transform 0.15s ease;
}

.clickable-stat:active {
  transform: scale(0.92);
}

.goal-color {
  color: var(--color-primary-light);
}

.assist-color {
  color: var(--color-accent-light);
}

/* Info Card */
.info-section {
  margin: 0 20px 16px;
  padding: 20px;
}

.info-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 700;
  color: var(--color-text);
  margin-bottom: 16px;
}

.info-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.info-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.info-label {
  font-size: 14px;
  color: var(--color-text-muted);
}

.info-value {
  font-size: 14px;
  color: var(--color-text);
  font-weight: 500;
}

/* Menu */
.menu-section {
  padding: 0 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
  cursor: pointer;
  transition: all 0.2s;
}

.menu-item:active {
  transform: scale(0.98);
}

.menu-icon-wrap {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.menu-text {
  flex: 1;
  font-size: 15px;
  font-weight: 500;
  color: var(--color-text);
}

/* Footer */
.profile-footer {
  text-align: center;
  padding: 32px 20px 16px;
  color: var(--color-text-muted);
  font-size: 12px;
  line-height: 1.8;
}

/* Avatar image style in header */
.avatar-img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
}

/* Edit popup styling */
.dark-popup {
  background: #1A1A2E !important;
  color: var(--color-text) !important;
}

.edit-popup-content {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 20px 0;
}

.popup-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 20px 16px;
  border-bottom: 1px solid var(--color-divider);
}

.popup-header h2 {
  font-size: 18px;
  font-weight: 700;
  margin: 0;
}

.popup-body {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
}

.edit-avatar-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-bottom: 24px;
}

.large-avatar-ring {
  width: 90px;
  height: 90px;
}

.avatar-edit-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 30%;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  border-bottom-left-radius: 50px;
  border-bottom-right-radius: 50px;
}

.upload-tip {
  font-size: 12px;
  color: var(--color-text-muted);
}

.edit-form-group {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 24px;
}

.password-toggle-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 0;
  border-top: 1px solid var(--color-divider);
  cursor: pointer;
}

.password-toggle-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
}

.password-form-group {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 8px;
  padding-bottom: 16px;
}

.popup-footer {
  padding: 16px 20px;
  border-top: 1px solid var(--color-divider);
}

.save-btn {
  height: 46px;
  font-size: 16px;
  font-weight: 700;
  border-radius: var(--radius-md) !important;
}

/* Custom Input Field styles to match dark theme */
:deep(.custom-field) {
  background: var(--color-bg-card) !important;
  border-radius: var(--radius-sm);
  padding: 10px 14px;
}

:deep(.custom-field .van-field__control) {
  color: var(--color-text) !important;
}

:deep(.custom-field .van-field__left-icon) {
  color: var(--color-primary) !important;
}

:deep(.custom-field::after) {
  display: none !important;
}
</style>
