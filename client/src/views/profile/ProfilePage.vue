<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { showDialog, showToast } from 'vant'
import { useUserStore } from '@/stores/user'
import { get } from '@/utils/request'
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
                {{ (userStore.userInfo.nickname || 'U').charAt(0) }}
              </div>
            </div>
          </div>
          <div class="user-primary">
            <h1 class="user-nickname">{{ userStore.userInfo.nickname || '球友' }}</h1>
            <p class="user-username">@{{ userStore.userInfo.username || 'user' }}</p>
          </div>
        </div>

        <div class="position-badge-wrap">
          <span class="position-badge">
            {{ getPositionEmoji(userStore.userInfo.position) }}
            {{ getPositionLabel(userStore.userInfo.position) }}
          </span>
        </div>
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
      <div class="menu-item glass-card" @click="showToast('敬请期待')">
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
</style>
