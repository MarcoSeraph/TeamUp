<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useUserStore } from '@/stores/user'
import { useHome } from '@/views/home/hooks/useHome'
import { navTo, navTab } from '@/utils/nav'
import CustomNavbar from '@/components/CustomNavbar.vue'

const userStore = useUserStore()
const { branchStore, stats, upcomingMatches, loading, loadData } = useHome()

const currentBranchIndex = computed(() => {
  const idx = branchStore.branchList.findIndex((b) => b.id === branchStore.currentBranchId)
  return idx >= 0 ? idx : 0
})

function handleBranchPickerChange(e: any) {
  const idx = Number(e.detail.value)
  const target = branchStore.branchList[idx]
  if (target) {
    branchStore.setCurrentBranch(target.id)
    loadData()
  }
}

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 6) return '夜深了'
  if (hour < 12) return '早上好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr)
  const month = d.getMonth() + 1
  const day = d.getDate()
  const hours = d.getHours().toString().padStart(2, '0')
  const mins = d.getMinutes().toString().padStart(2, '0')
  const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  return `${month}月${day}日 ${weekDays[d.getDay()]} ${hours}:${mins}`
}

function getStatusText(status: string): string {
  const map: Record<string, string> = {
    open: '报名中',
    full: '已满员',
    closed: '已结束',
    completed: '已结束',
    cancelled: '已取消',
  }
  return map[status] || status
}

function getStatusColor(status: string): string {
  const map: Record<string, string> = {
    open: 'var(--color-success)',
    full: 'var(--color-accent)',
    closed: 'var(--color-text-muted)',
    completed: 'var(--color-text-muted)',
    cancelled: 'var(--color-danger)',
  }
  return map[status] || 'var(--color-text-muted)'
}

function getStatusBg(status: string): string {
  const map: Record<string, string> = {
    open: 'var(--color-success-soft)',
    full: 'var(--color-accent-soft)',
    closed: 'var(--color-bg-subtle)',
    completed: 'var(--color-bg-subtle)',
    cancelled: 'var(--color-danger-soft)',
  }
  return map[status] || 'var(--color-bg-subtle)'
}

function goMatchDetail(id: number) {
  navTo(`/pages/match/detail?id=${id}`)
}

function goCreateMatch() {
  navTo('/pages/match/create')
}

function goMatchList() {
  navTab('/pages/match/list')
}

function goProfile() {
  navTab('/pages/profile/index')
}

onShow(() => {
  branchStore.fetchBranches()
  loadData()
})

onMounted(() => {
  loadData()
})
</script>

<template>
  <view class="home-page">
    <view class="home-hero">
      <CustomNavbar title="TeamUp" variant="hero" />
      <!-- Header -->
      <view v-if="userStore.userInfo?.role !== 'pending'" class="home-header">
        <view class="header-content">
          <view class="greeting-section">
            <view class="greeting-top-row">
              <text class="greeting-text">{{ getGreeting() }} 👋</text>
              <!-- 分舵选择器 -->
              <picker
                mode="selector"
                :range="branchStore.branchList"
                range-key="name"
                :value="currentBranchIndex"
                @change="handleBranchPickerChange"
              >
                <view class="home-branch-pill">
                  <text class="pill-dot">📍</text>
                  <text class="pill-name">{{ branchStore.currentBranch.name }}</text>
                  <text class="pill-arrow">▾</text>
                </view>
              </picker>
            </view>
            <text class="user-name">{{ userStore.userInfo?.nickname || '球友' }}</text>
          </view>
          <view class="header-avatar" @click="goProfile">
            <view class="avatar-ring">
              <view class="avatar-inner">
                <text>{{ (userStore.userInfo?.nickname || 'U').charAt(0) }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- Pending Lock Screen -->
    <view v-if="userStore.userInfo?.role === 'pending'" class="pending-lock">
      <view class="pending-emoji">🏟️</view>
      <view class="pending-message glass-card">
        <text>您的账号已被记录，请联系队长或管理员通过审核。</text>
        <text>审核通过后，您将能够查看和报名比赛。</text>
      </view>
    </view>

    <!-- Regular Home Page (Approved) -->
    <view v-else class="home-content">
      <!-- Stats Cards -->
      <view class="stats-section">
        <view class="stats-grid">
          <view class="stat-card glass-card">
            <view class="stat-icon" style="background: var(--color-primary-soft)">
              <wd-icon name="calendar" color="var(--color-primary)" size="22px" />
            </view>
            <view class="stat-info">
              <text class="stat-value">{{ stats.upcoming_count }}</text>
              <text class="stat-label">即将开始</text>
            </view>
          </view>

          <view class="stat-card glass-card">
            <view class="stat-icon" style="background: var(--color-accent-soft)">
              <wd-icon name="check-circle" color="var(--color-accent)" size="22px" />
            </view>
            <view class="stat-info">
              <text class="stat-value">{{ stats.my_signups }}</text>
              <text class="stat-label">我的报名</text>
            </view>
          </view>

          <view class="stat-card glass-card">
            <view class="stat-icon" style="background: var(--color-info-soft)">
              <wd-icon name="flag" color="var(--color-info)" size="22px" />
            </view>
            <view class="stat-info">
              <text class="stat-value">{{ stats.total_played }}</text>
              <text class="stat-label">参与场次</text>
            </view>
          </view>
        </view>
      </view>

      <!-- Quick Actions -->
      <view class="quick-actions" :class="{ 'single-action': userStore.userInfo.role === 'member' }">
        <view
          v-if="userStore.userInfo.role !== 'member'"
          class="action-btn primary-action glass-card"
          @click="goCreateMatch"
        >
          <view class="action-icon-wrap">
            <wd-icon name="add" size="24px" color="var(--color-text-inverse)" />
          </view>
          <text class="action-text">发起比赛</text>
        </view>
        <view class="action-btn secondary-action glass-card" @click="goMatchList">
          <view class="action-icon-wrap accent">
            <wd-icon name="search" size="24px" color="var(--color-text-inverse)" />
          </view>
          <text class="action-text">查看全部</text>
        </view>
      </view>

      <!-- Upcoming Matches -->
      <view class="section">
        <view class="section-header">
          <text class="section-title">⚽ 近期比赛</text>
          <text class="section-more" @click="goMatchList">查看全部 →</text>
        </view>

        <view v-if="loading" class="loading-state">
          <wd-loading color="var(--color-primary)" />
          <text>加载中...</text>
        </view>

        <view v-else-if="upcomingMatches.length === 0" class="empty-state">
          <view class="empty-icon">🏟️</view>
          <text class="empty-text">暂无近期比赛</text>
          <text class="empty-sub">快去发起一场比赛吧！</text>
        </view>

        <scroll-view v-else class="match-scroll" scroll-x enhanced :show-scrollbar="false">
          <view
            v-for="match in upcomingMatches"
            :key="match.id"
            class="match-card glass-card"
            @click="goMatchDetail(match.id)"
          >
            <view class="match-card-header">
              <text v-if="match.branch_name" class="branch-badge-tag">{{ match.branch_name }}</text>
              <view v-else></view>
              <text
                class="match-status"
                :style="{
                  color: getStatusColor(match.status),
                  background: getStatusBg(match.status),
                  borderColor: 'transparent',
                }"
              >
                {{ getStatusText(match.status) }}
              </text>
            </view>
            <text class="match-title">{{ match.title }}</text>
            <view class="match-info-row">
              <wd-icon name="clock" size="14px" color="var(--color-text-muted)" />
              <text>{{ formatDate(match.match_date) }}</text>
            </view>
            <view class="match-info-row">
              <wd-icon name="location" size="14px" color="var(--color-text-muted)" />
              <text>{{ match.location }}</text>
            </view>
            <view class="match-progress">
              <view class="progress-bar">
                <view
                  class="progress-fill"
                  :style="{
                    width: `${(match.confirmed_count / match.max_players) * 100}%`,
                    background:
                      match.confirmed_count >= match.max_players
                        ? 'var(--gradient-accent)'
                        : 'var(--gradient-primary)',
                  }"
                ></view>
              </view>
              <text class="progress-text">
                {{ match.confirmed_count }}/{{ match.max_players }} 人
              </text>
            </view>
          </view>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<style scoped>
.home-page {
  min-height: 100vh;
  background-color: var(--color-bg);
  padding-bottom: env(safe-area-inset-bottom);
}

.pending-lock {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 70vh;
  padding: 48rpx;
  box-sizing: border-box;
}

.pending-emoji {
  font-size: 96rpx;
  margin-bottom: 24rpx;
}

.pending-message {
  margin-top: 24rpx;
  padding: 48rpx 40rpx;
  text-align: center;
  color: var(--color-text-secondary);
  font-size: 30rpx;
  line-height: 1.6;
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  width: 100%;
  box-sizing: border-box;
}

.home-hero {
  position: relative;
  background: var(--gradient-hero);
  border-bottom-left-radius: 48rpx;
  border-bottom-right-radius: 48rpx;
}

.home-header {
  position: relative;
  padding: 8rpx 40rpx 72rpx;
}

.header-content {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.greeting-section {
  display: flex;
  flex-direction: column;
}

.greeting-top-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 8rpx;
}

.greeting-text {
  font-size: 28rpx;
  color: var(--color-text-inverse-secondary);
}

.home-branch-pill {
  display: inline-flex;
  align-items: center;
  gap: 6rpx;
  background: rgba(255, 255, 255, 0.18);
  border: 1rpx solid rgba(255, 255, 255, 0.28);
  padding: 6rpx 16rpx;
  border-radius: 28rpx;
}

.pill-dot {
  font-size: 22rpx;
}

.pill-name {
  font-size: 24rpx;
  font-weight: 600;
  color: var(--color-text-inverse);
}

.pill-arrow {
  font-size: 20rpx;
  color: var(--color-text-inverse);
  margin-left: 2rpx;
}

.branch-badge-tag {
  font-size: 20rpx;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  background: var(--color-primary-soft);
  color: var(--color-primary);
  font-weight: 500;
  border: 1rpx solid var(--color-primary-soft);
}

.user-name {
  font-size: 48rpx;
  font-weight: 700;
  color: var(--color-text-inverse);
}

.avatar-ring {
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  padding: 4rpx;
  background: var(--color-bg-card);
  box-shadow: var(--shadow-card);
}

.avatar-inner {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: var(--color-bg-elevated);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 36rpx;
  font-weight: 700;
  color: var(--color-primary-dark);
}

.home-content {
  position: relative;
  z-index: 1;
}

/* Stats */
.stats-section {
  position: relative;
  z-index: 2;
  padding: 0 40rpx;
  margin-top: -32rpx;
}

.stats-grid {
  display: flex;
  gap: 24rpx;
}

.stat-card {
  flex: 1;
  padding: 32rpx 24rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20rpx;
}

.stat-icon {
  width: 88rpx;
  height: 88rpx;
  border-radius: 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stat-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
}

.stat-value {
  font-size: 44rpx;
  font-weight: 700;
  color: var(--color-text);
}

.stat-label {
  font-size: 22rpx;
  color: var(--color-text-muted);
}

/* Quick Actions */
.quick-actions {
  display: flex;
  gap: 24rpx;
  padding: 40rpx;
}

.action-btn {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 32rpx;
}

.action-icon-wrap {
  width: 88rpx;
  height: 88rpx;
  border-radius: 24rpx;
  background: var(--gradient-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.action-icon-wrap.accent {
  background: var(--gradient-accent);
}

.action-text {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--color-text);
}

/* Section */
.section {
  padding: 0 40rpx 40rpx;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 32rpx;
}

.section-title {
  font-size: 36rpx;
  font-weight: 700;
  color: var(--color-text);
}

.section-more {
  font-size: 26rpx;
  color: var(--color-primary);
  font-weight: 500;
}

/* Match Cards Scroll */
.match-scroll {
  display: flex;
  padding-bottom: 8rpx;
  white-space: nowrap;
  width: 100%;
}

.match-card {
  display: inline-block;
  min-width: 520rpx;
  max-width: 560rpx;
  padding: 36rpx;
  margin-right: 28rpx;
  white-space: normal;
  box-sizing: border-box;
}

.match-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16rpx;
}

.match-status {
  font-size: 22rpx;
  font-weight: 600;
  padding: 4rpx 16rpx;
  border: 2rpx solid;
  border-radius: 40rpx;
}

.match-title {
  font-size: 32rpx;
  font-weight: 700;
  color: var(--color-text);
  margin-bottom: 24rpx;
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.match-info-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  font-size: 26rpx;
  color: var(--color-text-secondary);
  margin-bottom: 12rpx;
}

.match-progress {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-top: 24rpx;
}

.progress-bar {
  flex: 1;
  height: 12rpx;
  background: var(--color-bg-input);
  border-radius: 6rpx;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 6rpx;
  transition: width 0.6s ease;
}

.progress-text {
  font-size: 24rpx;
  color: var(--color-text-muted);
  font-weight: 600;
  white-space: nowrap;
}

/* Loading & Empty */
.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24rpx;
  padding: 80rpx 0;
  color: var(--color-text-muted);
  font-size: 28rpx;
}

.empty-state {
  text-align: center;
  padding: 80rpx 0;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.empty-icon {
  font-size: 96rpx;
  margin-bottom: 24rpx;
}

.empty-text {
  font-size: 32rpx;
  color: var(--color-text-secondary);
  font-weight: 600;
}

.empty-sub {
  font-size: 26rpx;
  color: var(--color-text-muted);
  margin-top: 8rpx;
}
</style>
