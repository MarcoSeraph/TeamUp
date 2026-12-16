<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useUserStore } from '@/stores/user'
import { get, put, post } from '@/utils/request'
import { toast, toastSuccess, showConfirm } from '@/utils/feedback'
import { navTo } from '@/utils/nav'
import { resolveAssetUrl } from '@/utils/asset'
import { validateUsername } from '@/utils/username'
import PlayerStatsDetail from '@/components/PlayerStatsDetail.vue'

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
    await showConfirm({
      title: '确认退出',
      message: '确定要退出登录吗？',
      confirmText: '退出',
      cancelText: '取消',
    })
    userStore.logout()
    toast('已退出登录')
    uni.reLaunch({ url: '/pages/login/index' })
  } catch {
    // cancelled
  }
}

onShow(() => {
  loadStats()
})

// ---- Edit Profile state & logic ----
const showEditPopup = ref(false)
const editNickname = ref('')
const editUsername = ref('')
const editPhone = ref('')
const editPosition = ref('')
const uploadLoading = ref(false)
const editAvatarUrl = ref('')
const saveLoading = ref(false)

// Change password state
const showChangePassword = ref(false)
const oldPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')

const positionOptions = [
  { label: '前锋 (ST)', value: 'ST' },
  { label: '左边锋 (LW)', value: 'LW' },
  { label: '右边锋 (RW)', value: 'RW' },
  { label: '前腰 (CAM)', value: 'CAM' },
  { label: '中前卫 (CM)', value: 'CM' },
  { label: '后腰 (CDM)', value: 'CDM' },
  { label: '中后卫 (CB)', value: 'CB' },
  { label: '左后卫 (LB)', value: 'LB' },
  { label: '右后卫 (RB)', value: 'RB' },
  { label: '守门员 (GK)', value: 'GK' },
]

function openEditProfile() {
  editNickname.value = userStore.userInfo.nickname || ''
  editUsername.value = userStore.userInfo.username || ''
  editPhone.value = userStore.userInfo.phone || ''
  editPosition.value = userStore.userInfo.position || ''
  editAvatarUrl.value = userStore.userInfo.avatar_url || ''
  showChangePassword.value = false
  oldPassword.value = ''
  newPassword.value = ''
  confirmPassword.value = ''
  showEditPopup.value = true
}

/** W3：uni.chooseImage → 临时文件转 base64 → 复用 /auth/upload-avatar（后端不动，A4） */
function chooseAvatarImage() {
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    success: (res) => {
      const filePath = res.tempFilePaths?.[0]
      if (!filePath) return
      uni.getFileInfo({
        filePath,
        success: (info) => {
          if (info.size > 2 * 1024 * 1024) {
            toast('图片大小不能超过 2MB')
            return
          }
          uploadFileAsBase64(filePath)
        },
        fail: () => toast('读取图片失败'),
      })
    },
  })
}

function uploadFileAsBase64(filePath: string): void {
  uploadLoading.value = true
  uni.getFileSystemManager().readFile({
    filePath,
    encoding: 'base64',
    success: async (res) => {
      const ext = (filePath.split('.').pop() || 'png').toLowerCase()
      const format = ext === 'jpg' ? 'jpeg' : ext
      try {
        const uploadRes = await post<{ avatar_url: string }>('/auth/upload-avatar', {
          image: `data:image/${format};base64,${res.data}`,
        })
        editAvatarUrl.value = uploadRes.data.avatar_url
        toastSuccess('头像上传成功')
        await userStore.fetchProfile()
      } catch {
        // 错误提示由请求层统一处理
      } finally {
        uploadLoading.value = false
      }
    },
    fail: () => {
      uploadLoading.value = false
      toast('读取图片失败')
    },
  })
}

async function handleSaveProfile() {
  if (!editNickname.value.trim()) {
    toast('请输入昵称')
    return
  }

  // 用户名：与当前值相同则不提交（避免无谓的唯一性校验）；
  // 变更后不能为空 —— 服务端对空串是按「不修改」处理的，会静默无效果
  const originalUsername = userStore.userInfo.username || ''
  const rawUsername = editUsername.value.trim()
  const usernameChanged = rawUsername !== originalUsername
  if (usernameChanged) {
    if (!rawUsername) {
      toast('用户名不能为空')
      return
    }
    const checked = validateUsername(rawUsername, originalUsername)
    if (!checked.ok) {
      toast(checked.message || '用户名格式不正确')
      return
    }
  }

  saveLoading.value = true
  try {
    // 1. Update Profile (nickname, username, phone, position)
    const payload: Record<string, unknown> = {
      nickname: editNickname.value.trim(),
      phone: editPhone.value.trim(),
      position: editPosition.value,
    }
    if (usernameChanged) {
      payload.username = rawUsername
    }
    await put('/auth/update-profile', payload)

    // 2. Change Password if filled
    if (showChangePassword.value && (oldPassword.value || newPassword.value || confirmPassword.value)) {
      if (!oldPassword.value || !newPassword.value) {
        toast('原密码和新密码均不能为空')
        saveLoading.value = false
        return
      }
      if (newPassword.value.length < 6) {
        toast('新密码长度至少为 6 位')
        saveLoading.value = false
        return
      }
      if (newPassword.value !== confirmPassword.value) {
        toast('两次输入的新密码不一致')
        saveLoading.value = false
        return
      }
      await put('/auth/change-password', {
        oldPassword: oldPassword.value,
        newPassword: newPassword.value,
      })
    }

    toastSuccess('个人信息更新成功 ⚽')
    await userStore.fetchProfile()
    showEditPopup.value = false
  } catch {
    // handled
  } finally {
    saveLoading.value = false
  }
}

function goPlayerManagement() {
  navTo('/pagesAdmin/admin/players')
}

function goUniformStats() {
  navTo('/pagesAdmin/admin/uniform-stats')
}

function comingSoon() {
  toast('敬请期待')
}
</script>

<template>
  <view class="profile-page">
    <!-- Header -->
    <view class="profile-header">
      <view class="header-bg-shape"></view>
      <view class="header-bg-shape-2"></view>

      <view class="header-content">
        <view class="avatar-section">
          <view class="avatar-outer">
            <view class="avatar-ring">
              <view class="avatar-inner">
                <image
                  v-if="userStore.userInfo.avatar_url"
                  :src="resolveAssetUrl(userStore.userInfo.avatar_url)"
                  class="avatar-img"
                  mode="aspectFill"
                />
                <text v-else>{{ (userStore.userInfo.nickname || 'U').charAt(0) }}</text>
              </view>
            </view>
          </view>
          <view class="user-primary">
            <text class="user-nickname">{{ userStore.userInfo.nickname || '球友' }}</text>
            <text class="user-username">@{{ userStore.userInfo.username || 'user' }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- Stats -->
    <view class="stats-row">
      <view class="stat-item">
        <text class="stat-number">{{ totalPlayed }}</text>
        <text class="stat-desc">参与场次</text>
      </view>
      <view class="stat-divider"></view>
      <view class="stat-item clickable-stat" @click="showStatsDetail = true">
        <text class="stat-number goal-color">⚽ {{ totalGoals }}</text>
        <view class="stat-desc-row">
          <text class="stat-desc">进球</text>
          <wd-icon name="arrow-right" size="10px" color="var(--color-text-muted)" />
        </view>
      </view>
      <view class="stat-divider"></view>
      <view class="stat-item clickable-stat" @click="showStatsDetail = true">
        <text class="stat-number assist-color">🎯 {{ totalAssists }}</text>
        <view class="stat-desc-row">
          <text class="stat-desc">助攻</text>
          <wd-icon name="arrow-right" size="10px" color="var(--color-text-muted)" />
        </view>
      </view>
    </view>

    <!-- Info Card -->
    <view class="info-section glass-card">
      <view class="info-title">
        <wd-icon name="user" size="18px" color="var(--color-primary)" />
        <text>个人信息</text>
      </view>

      <view class="info-list">
        <view class="info-item">
          <text class="info-label">昵称</text>
          <text class="info-value">{{ userStore.userInfo.nickname || '-' }}</text>
        </view>
        <view class="info-item">
          <text class="info-label">用户名</text>
          <text class="info-value">{{ userStore.userInfo.username || '-' }}</text>
        </view>
        <view class="info-item">
          <text class="info-label">位置</text>
          <text class="info-value">
            {{ getPositionEmoji(userStore.userInfo.position) }}
            {{ getPositionLabel(userStore.userInfo.position) }}
          </text>
        </view>
        <view class="info-item">
          <text class="info-label">手机</text>
          <text class="info-value">{{ userStore.userInfo.phone || '未绑定' }}</text>
        </view>
        <view class="info-item">
          <text class="info-label">常驻分舵</text>
          <text class="info-value">📍 {{ userStore.userInfo.branch_name || '宁波分舵' }}</text>
        </view>
        <view class="info-item">
          <text class="info-label">角色</text>
          <text class="info-value">
            {{ userStore.userInfo.role === 'admin' ? '管理员' : (userStore.userInfo.role === 'editor' ? '记录员' : '成员') }}
          </text>
        </view>
      </view>
    </view>

    <!-- Menu -->
    <view class="menu-section">
      <view class="menu-item glass-card" @click="openEditProfile">
        <view class="menu-icon-wrap" style="background: rgba(16, 185, 129, 0.12)">
          <wd-icon name="edit" size="20px" color="var(--color-primary)" />
        </view>
        <text class="menu-text">编辑资料</text>
        <wd-icon name="arrow-right" size="16px" color="var(--color-text-muted)" />
      </view>

      <!-- Player Management for admins and editors -->
      <view
        v-if="userStore.userInfo.role === 'admin' || userStore.userInfo.role === 'editor'"
        class="menu-item glass-card"
        @click="goPlayerManagement"
      >
        <view class="menu-icon-wrap" style="background: rgba(16, 185, 129, 0.12)">
          <wd-icon name="usergroup" size="20px" color="var(--color-primary)" />
        </view>
        <text class="menu-text">球员管理</text>
        <wd-icon name="arrow-right" size="16px" color="var(--color-text-muted)" />
      </view>

      <!-- Uniform Statistics for admins and editors -->
      <view
        v-if="userStore.userInfo.role === 'admin' || userStore.userInfo.role === 'editor'"
        class="menu-item glass-card"
        @click="goUniformStats"
      >
        <view class="menu-icon-wrap" style="background: rgba(14, 165, 233, 0.12)">
          <wd-icon name="chart-bar" size="20px" color="#0EA5E9" />
        </view>
        <text class="menu-text">队服与体能统计</text>
        <wd-icon name="arrow-right" size="16px" color="var(--color-text-muted)" />
      </view>

      <view class="menu-item glass-card" @click="comingSoon">
        <view class="menu-icon-wrap" style="background: rgba(245, 158, 11, 0.12)">
          <wd-icon name="order-ascending" size="20px" color="var(--color-accent)" />
        </view>
        <text class="menu-text">我的比赛记录</text>
        <wd-icon name="arrow-right" size="16px" color="var(--color-text-muted)" />
      </view>

      <view class="menu-item glass-card" @click="comingSoon">
        <view class="menu-icon-wrap" style="background: rgba(99, 102, 241, 0.12)">
          <wd-icon name="info-circle" size="20px" color="#818CF8" />
        </view>
        <text class="menu-text">关于 TeamUp</text>
        <wd-icon name="arrow-right" size="16px" color="var(--color-text-muted)" />
      </view>

      <view class="menu-item glass-card" @click="handleLogout">
        <view class="menu-icon-wrap" style="background: rgba(239, 68, 68, 0.12)">
          <wd-icon name="error-circle" size="20px" color="var(--color-danger)" />
        </view>
        <text class="menu-text logout-text">退出登录</text>
        <wd-icon name="arrow-right" size="16px" color="var(--color-text-muted)" />
      </view>
    </view>

    <!-- Footer -->
    <view class="profile-footer">
      <text>TeamUp v1.0.0</text>
      <text>让踢球更简单 ⚽</text>
    </view>

    <view class="bottom-spacer"></view>

    <!-- Player Stats Detail Popup -->
    <PlayerStatsDetail
      v-model:show="showStatsDetail"
      :user-id="userStore.userInfo.id"
      :nickname="userStore.userInfo.nickname || '球友'"
    />

    <!-- Edit Profile Popup -->
    <wd-popup
      v-model="showEditPopup"
      position="bottom"
      closable
      custom-class="edit-popup"
    >
      <view class="edit-popup-content">
        <view class="popup-header">
          <text class="popup-h2">编辑资料</text>
        </view>

        <scroll-view scroll-y class="popup-body">
          <!-- Avatar section inside popup -->
          <view class="edit-avatar-section">
            <view class="avatar-ring large-avatar-ring" @click="chooseAvatarImage">
              <view class="avatar-inner">
                <image
                  v-if="editAvatarUrl"
                  :src="resolveAssetUrl(editAvatarUrl)"
                  class="avatar-img"
                  mode="aspectFill"
                />
                <text v-else>{{ (editNickname || 'U').charAt(0) }}</text>
                <view class="avatar-edit-overlay">
                  <wd-icon name="camera" size="18px" color="#fff" />
                </view>
              </view>
            </view>
            <text class="upload-tip">{{ uploadLoading ? '上传中...' : '点击更换头像' }}</text>
          </view>

          <!-- Basic info fields -->
          <view class="edit-form-group">
            <view class="field-group">
              <text class="field-label">昵称</text>
              <view class="custom-field">
                <wd-input v-model="editNickname" no-border placeholder="请输入昵称" custom-class="inner-input" />
              </view>
            </view>

            <view class="field-group">
              <text class="field-label">用户名</text>
              <view class="custom-field">
                <wd-input
                  v-model="editUsername"
                  no-border
                  placeholder="2-20 个字符，队内展示用"
                  :maxlength="20"
                  custom-class="inner-input"
                />
              </view>
            </view>

            <view class="field-group">
              <text class="field-label">手机号</text>
              <view class="custom-field">
                <wd-input v-model="editPhone" no-border placeholder="请输入手机号" custom-class="inner-input" />
              </view>
            </view>

            <view class="field-group">
              <text class="field-label">场上位置</text>
              <view class="custom-field picker-cell">
                <wd-picker
                  v-model="editPosition"
                  :columns="positionOptions"
                  label=""
                  :placeholder="editPosition ? getPositionLabel(editPosition) : '请选择位置'"
                  :show-label="false"
                />
              </view>
            </view>
          </view>

          <!-- Change password collapsible section -->
          <view class="password-toggle-row" @click="showChangePassword = !showChangePassword">
            <view class="password-toggle-title">
              <wd-icon name="secured" size="16px" color="var(--color-accent)" />
              <text>修改登录密码</text>
            </view>
            <wd-icon
              :name="showChangePassword ? 'arrow-up' : 'arrow-down'"
              size="14px"
              color="var(--color-text-muted)"
            />
          </view>

          <view v-if="showChangePassword" class="password-form-group">
            <view class="field-group">
              <text class="field-label">原密码</text>
              <view class="custom-field">
                <wd-input
                  v-model="oldPassword"
                  no-border
                  password
                  show-password
                  placeholder="请输入当前密码"
                  custom-class="inner-input"
                />
              </view>
            </view>

            <view class="field-group">
              <text class="field-label">新密码</text>
              <view class="custom-field">
                <wd-input
                  v-model="newPassword"
                  no-border
                  password
                  show-password
                  placeholder="密码至少为 6 位"
                  custom-class="inner-input"
                />
              </view>
            </view>

            <view class="field-group">
              <text class="field-label">确认新密码</text>
              <view class="custom-field">
                <wd-input
                  v-model="confirmPassword"
                  no-border
                  password
                  show-password
                  placeholder="请再次输入新密码"
                  custom-class="inner-input"
                />
              </view>
            </view>
          </view>

          <view class="popup-body-spacer"></view>
        </scroll-view>

        <view class="popup-footer">
          <wd-button block custom-class="save-btn gradient-btn" :loading="saveLoading" @click="handleSaveProfile">
            保 存
          </wd-button>
        </view>
      </view>
    </wd-popup>
  </view>
</template>

<style scoped>
.profile-page {
  min-height: 100vh;
  background: var(--color-bg);
}

/* Header */
.profile-header {
  position: relative;
  padding: 48rpx 40rpx 64rpx;
  padding-top: calc(env(safe-area-inset-top) + 48rpx);
  overflow: hidden;
}

.header-bg-shape {
  position: absolute;
  top: -160rpx;
  left: -120rpx;
  width: 500rpx;
  height: 500rpx;
  background: var(--color-primary);
  border-radius: 50%;
  opacity: 0.06;
  filter: blur(120rpx);
}

.header-bg-shape-2 {
  position: absolute;
  top: -40rpx;
  right: -80rpx;
  width: 360rpx;
  height: 360rpx;
  background: var(--color-accent);
  border-radius: 50%;
  opacity: 0.05;
  filter: blur(100rpx);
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
  gap: 32rpx;
}

.avatar-outer {
  position: relative;
}

.avatar-ring {
  width: 144rpx;
  height: 144rpx;
  border-radius: 50%;
  padding: 6rpx;
  background: var(--gradient-primary);
  box-shadow: 0 8rpx 40rpx rgba(16, 185, 129, 0.3);
}

.avatar-inner {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: var(--color-bg-card);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 56rpx;
  font-weight: 800;
  color: var(--color-primary);
  overflow: hidden;
  position: relative;
}

.user-primary {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.user-nickname {
  font-size: 44rpx;
  font-weight: 800;
  color: var(--color-text);
}

.user-username {
  font-size: 28rpx;
  color: var(--color-text-muted);
}

/* Stats */
.stats-row {
  display: flex;
  align-items: stretch;
  margin: 0 40rpx 40rpx;
  padding: 40rpx 32rpx;
  background: var(--glass-bg);
  backdrop-filter: blur(40rpx);
  border: 2rpx solid var(--glass-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--glass-shadow);
}

.stat-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}

.stat-desc-row {
  display: flex;
  align-items: center;
  gap: 4rpx;
}

.stat-divider {
  width: 2rpx;
  background: var(--color-divider);
  margin: 8rpx 0;
}

.stat-number {
  font-size: 40rpx;
  font-weight: 700;
  color: var(--color-text);
}

.stat-desc {
  font-size: 22rpx;
  color: var(--color-text-muted);
}

.clickable-stat {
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
  margin: 0 40rpx 32rpx;
  padding: 40rpx;
}

.info-title {
  display: flex;
  align-items: center;
  gap: 16rpx;
  font-size: 30rpx;
  font-weight: 700;
  color: var(--color-text);
  margin-bottom: 32rpx;
}

.info-list {
  display: flex;
  flex-direction: column;
  gap: 28rpx;
}

.info-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.info-label {
  font-size: 28rpx;
  color: var(--color-text-muted);
}

.info-value {
  font-size: 28rpx;
  color: var(--color-text);
  font-weight: 500;
}

/* Menu */
.menu-section {
  padding: 0 40rpx;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 28rpx;
  padding: 32rpx;
}

.menu-icon-wrap {
  width: 80rpx;
  height: 80rpx;
  border-radius: 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.menu-text {
  flex: 1;
  font-size: 30rpx;
  font-weight: 500;
  color: var(--color-text);
}

.logout-text {
  color: var(--color-danger);
}

/* Footer */
.profile-footer {
  text-align: center;
  padding: 64rpx 40rpx 32rpx;
  color: var(--color-text-muted);
  font-size: 24rpx;
  line-height: 1.8;
  display: flex;
  flex-direction: column;
}

.bottom-spacer {
  height: 80rpx;
}

/* Avatar image style in header */
.avatar-img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
}

/* Edit popup styling */
.edit-popup-content {
  display: flex;
  flex-direction: column;
  height: 80vh;
  padding: 40rpx 0 0;
  background: var(--color-bg);
  border-radius: 32rpx 32rpx 0 0;
}

.popup-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 40rpx 32rpx;
  border-bottom: 2rpx solid var(--color-divider);
}

.popup-h2 {
  font-size: 36rpx;
  font-weight: 700;
  color: var(--color-text);
}

.popup-body {
  flex: 1;
  padding: 40rpx;
  box-sizing: border-box;
}

.popup-body-spacer {
  height: 40rpx;
}

.edit-avatar-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 48rpx;
}

.large-avatar-ring {
  width: 180rpx;
  height: 180rpx;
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
  border-bottom-left-radius: 100rpx;
  border-bottom-right-radius: 100rpx;
}

.upload-tip {
  font-size: 24rpx;
  color: var(--color-text-muted);
}

.edit-form-group {
  display: flex;
  flex-direction: column;
  gap: 32rpx;
  margin-bottom: 48rpx;
}

.password-toggle-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 32rpx 0;
  border-top: 2rpx solid var(--color-divider);
}

.password-toggle-title {
  display: flex;
  align-items: center;
  gap: 16rpx;
  font-size: 28rpx;
  font-weight: 600;
  color: var(--color-text);
}

.password-form-group {
  display: flex;
  flex-direction: column;
  gap: 32rpx;
  margin-top: 16rpx;
  padding-bottom: 32rpx;
}

.popup-footer {
  padding: 32rpx 40rpx calc(32rpx + env(safe-area-inset-bottom));
  border-top: 2rpx solid var(--color-divider);
}

/* Custom Input Field styles to match dark theme */
.custom-field {
  background: var(--color-bg-card);
  border-radius: var(--radius-sm);
  padding: 10rpx 14rpx;
}

.picker-cell {
  padding: 0;
}
</style>

<style lang="scss">
.edit-popup {
  background: transparent;
}

.inner-input {
  background: transparent !important;
}

.picker-cell {
  .wd-picker__cell {
    background: transparent !important;
  }
}
</style>
