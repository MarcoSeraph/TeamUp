<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app'
import { useMatchList } from '@/views/match/hooks/useMatchList'
import { useUserStore } from '@/stores/user'
import { navTo } from '@/utils/nav'
import { onLineupPublished } from '@/composables/useWS'

const userStore = useUserStore()
const {
  branchStore,
  activeTab,
  matchList,
  loading,
  finished,
  refreshing,
  tabs,
  loadMore,
  onRefresh,
  onTabChange,
  switchBranch,
} = useMatchList()

const currentBranchIndex = computed(() => {
  const idx = branchStore.branchList.findIndex((b) => b.id === branchStore.currentBranchId)
  return idx >= 0 ? idx : 0
})

function handleBranchPickerChange(e: any) {
  const idx = Number(e.detail.value)
  const target = branchStore.branchList[idx]
  if (target) {
    switchBranch(target.id)
  }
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

function getStatusType(status: string): 'primary' | 'success' | 'warning' | 'danger' | 'default' {
  const map: Record<string, 'primary' | 'success' | 'warning' | 'danger' | 'default'> = {
    open: 'success',
    full: 'warning',
    closed: 'default',
    completed: 'default',
    cancelled: 'danger',
  }
  return map[status] || 'default'
}

function goDetail(id: number) {
  navTo(`/pages/match/detail?id=${id}`)
}

function goCreate() {
  navTo('/pages/match/create')
}

function canRecordStats(match: any): boolean {
  const role = userStore.userInfo.role
  return role === 'admin' || role === 'editor' || match.creator_id === userStore.userInfo.id
}

onShow(() => {
  branchStore.fetchBranches()
})

onMounted(() => {
  loadMore()
  // 实时通知（Task 4.2）：阵容发布 → 刷新列表
  offWsNotify = onLineupPublished(() => onRefresh())
})

let offWsNotify: (() => void) | null = null
onUnmounted(() => {
  offWsNotify?.()
  offWsNotify = null
})

onPullDownRefresh(async () => {
  await onRefresh()
  uni.stopPullDownRefresh()
})

onReachBottom(() => {
  loadMore()
})
</script>

<template>
  <view class="match-list-page">
    <!-- Pending Lock Screen -->
    <view v-if="userStore.userInfo.role === 'pending'" class="pending-lock">
      <view class="pending-emoji">🏟️</view>
      <view class="pending-message">
        <text>您的账号已被记录，请联系队长或管理员通过审核。</text>
        <text>审核通过后，您将能够查看和报名比赛。</text>
      </view>
    </view>

    <!-- Regular Match List (Approved) -->
    <template v-else>
      <!-- Header -->
      <view class="page-header">
        <view class="header-bg-decor"></view>
        <view class="header-top-row">
          <view class="title-group">
            <text class="page-title">⚽ 比赛列表</text>
            <text class="page-subtitle">找到适合你的同城球局</text>
          </view>
          <!-- 分舵切换器 -->
          <picker
            mode="selector"
            :range="branchStore.branchList"
            range-key="name"
            :value="currentBranchIndex"
            @change="handleBranchPickerChange"
          >
            <view class="branch-pill">
              <text class="pill-dot">📍</text>
              <text class="pill-name">{{ branchStore.currentBranch.name }}</text>
              <text class="pill-arrow">▾</text>
            </view>
          </picker>
        </view>
      </view>

      <!-- Tabs -->
      <view class="tabs-wrapper">
        <scroll-view class="tabs-scroll" scroll-x enhanced :show-scrollbar="false">
          <view
            v-for="(tab, idx) in tabs"
            :key="idx"
            class="tab-item"
            :class="{ active: activeTab === idx }"
            @click="activeTab = idx; onTabChange()"
          >
            {{ tab.label }}
          </view>
        </scroll-view>
      </view>

      <!-- List -->
      <view class="list-container">
        <view v-if="!loading && matchList.length === 0 && finished" class="empty-state">
          <view class="empty-icon">🏟️</view>
          <text class="empty-text">暂无比赛</text>
          <text v-if="userStore.userInfo.role !== 'member'" class="empty-sub">快去发起一场比赛吧！</text>
          <wd-button v-if="userStore.userInfo.role !== 'member'" class="gradient-btn empty-btn" @click="goCreate">
            发起比赛
          </wd-button>
        </view>

        <view
          v-for="match in matchList"
          :key="match.id"
          class="match-item glass-card"
          @click="goDetail(match.id)"
        >
          <view class="match-item-top">
            <text class="match-item-title">{{ match.title }}</text>
            <view class="match-tags-container">
              <text v-if="match.branch_name" class="branch-badge-tag">
                {{ match.branch_name }}
              </text>
              <text
                v-if="(match.status === 'closed' || match.status === 'completed') && canRecordStats(match) && match.has_stats"
                class="stats-status-badge recorded"
              >
                数据已录入
              </text>
              <text
                v-if="(match.status === 'closed' || match.status === 'completed') && canRecordStats(match) && !match.has_stats"
                class="stats-status-badge pending"
              >
                未录入数据
              </text>
              <text class="match-tag" :class="'tag-' + getStatusType(match.status)">
                {{ getStatusText(match.status) }}
              </text>
            </view>
          </view>

          <view class="match-item-info">
            <view class="info-row">
              <wd-icon name="clock" size="15px" color="var(--color-primary)" />
              <text>{{ formatDate(match.match_date) }}</text>
            </view>
            <view class="info-row">
              <wd-icon name="location" size="15px" color="var(--color-accent)" />
              <text>{{ match.location }}</text>
            </view>
            <view class="info-row" v-if="match.cost_per_person > 0">
              <wd-icon name="money-circle" size="15px" color="#FBBF24" />
              <text>¥{{ match.cost_per_person }}/人</text>
            </view>
          </view>

          <view class="match-item-footer">
            <view class="progress-section">
              <view class="progress-bar">
                <view
                  class="progress-fill"
                  :style="{
                    width: `${Math.min(((match.confirmed_count + (match.guests_count || 0)) / match.max_players) * 100, 100)}%`,
                    background: (match.confirmed_count + (match.guests_count || 0)) >= match.max_players ? 'var(--gradient-accent)' : 'var(--gradient-primary)',
                  }"
                ></view>
              </view>
              <text class="progress-label">
                <text class="progress-count">{{ match.confirmed_count + (match.guests_count || 0) }}</text>
                /{{ match.max_players }} 人已报名 <text v-if="match.guests_count" class="guest-text">(含{{ match.guests_count }}名外挂)</text>
              </text>
            </view>
            <wd-icon name="arrow-right" size="16px" color="var(--color-text-muted)" />
          </view>
        </view>

        <view v-if="matchList.length > 0" class="load-more">
          <wd-loading v-if="loading" color="var(--color-primary)" />
          <text v-else-if="finished" class="finished-text">没有更多了</text>
        </view>
      </view>

      <!-- FAB -->
      <view v-if="userStore.userInfo.role !== 'member'" class="fab-btn" @click="goCreate">
        <wd-icon name="add" size="26px" color="#fff" />
      </view>
    </template>
  </view>
</template>

<style scoped>
.match-list-page {
  min-height: 100vh;
  background: var(--color-bg);
  padding-bottom: 40rpx;
}

.pending-lock {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 80vh;
  padding: 48rpx;
}

.pending-emoji {
  font-size: 112rpx;
  margin-bottom: 32rpx;
}

.pending-message {
  margin-top: 48rpx;
  text-align: center;
  color: var(--color-text-secondary);
  font-size: 30rpx;
  line-height: 1.6;
  display: flex;
  flex-direction: column;
}

/* Header */
.page-header {
  position: relative;
  padding: 40rpx 40rpx 32rpx;
  padding-top: calc(env(safe-area-inset-top) + 40rpx);
  overflow: hidden;
}

.header-bg-decor {
  position: absolute;
  top: -120rpx;
  right: -80rpx;
  width: 320rpx;
  height: 320rpx;
  background: var(--color-primary);
  border-radius: 50%;
  opacity: 0.06;
  filter: blur(80rpx);
}

.header-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: relative;
  z-index: 1;
}

.title-group {
  display: flex;
  flex-direction: column;
}

.branch-pill {
  display: flex;
  align-items: center;
  gap: 6rpx;
  background: rgba(255, 255, 255, 0.95);
  border: 1.5rpx solid rgba(47, 107, 255, 0.25);
  padding: 10rpx 20rpx;
  border-radius: 32rpx;
  box-shadow: 0 4rpx 16rpx rgba(47, 107, 255, 0.12);
}

.pill-dot {
  font-size: 24rpx;
}

.pill-name {
  font-size: 26rpx;
  font-weight: 600;
  color: #2f6bff;
}

.pill-arrow {
  font-size: 22rpx;
  color: #2f6bff;
  margin-left: 2rpx;
}

.branch-badge-tag {
  font-size: 20rpx;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  background: #f0f5ff;
  color: #2f6bff;
  font-weight: 500;
  border: 1rpx solid rgba(47, 107, 255, 0.2);
}

.page-title {
  font-size: 52rpx;
  font-weight: 800;
  color: var(--color-text);
  display: block;
}

.page-subtitle {
  font-size: 28rpx;
  color: var(--color-text-muted);
  margin-top: 8rpx;
  display: block;
}

/* Tabs */
.tabs-wrapper {
  padding: 0 40rpx 24rpx;
}

.tabs-scroll {
  display: flex;
  white-space: nowrap;
  width: 100%;
}

.tab-item {
  display: inline-block;
  padding: 16rpx 36rpx;
  margin-right: 16rpx;
  border-radius: 40rpx;
  font-size: 26rpx;
  font-weight: 600;
  color: var(--color-text-muted);
  background: var(--color-bg-card);
  white-space: nowrap;
  border: 2rpx solid transparent;
}

.tab-item.active {
  color: #fff;
  background: var(--gradient-primary);
  border-color: var(--color-primary);
  box-shadow: 0 4rpx 24rpx rgba(16, 185, 129, 0.3);
}

/* List */
.list-container {
  padding: 0 40rpx;
}

.match-item {
  padding: 36rpx;
  margin-bottom: 28rpx;
}

.match-item-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 24rpx;
  margin-bottom: 24rpx;
}

.match-item-title {
  font-size: 32rpx;
  font-weight: 700;
  color: var(--color-text);
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.match-tags-container {
  display: flex;
  gap: 16rpx;
  align-items: center;
  flex-shrink: 0;
}

.match-tag {
  flex-shrink: 0;
  font-size: 22rpx;
  font-weight: 600;
  padding: 6rpx 20rpx;
  border-radius: 40rpx;
}

.match-tag.tag-success {
  background: rgba(16, 185, 129, 0.12);
  color: var(--color-success);
}

.match-tag.tag-warning {
  background: rgba(245, 158, 11, 0.12);
  color: var(--color-warning);
}

.match-tag.tag-danger {
  background: rgba(239, 68, 68, 0.12);
  color: var(--color-danger);
}

.match-tag.tag-default {
  background: var(--color-bg-input);
  color: var(--color-text-muted);
}

.match-item-info {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
  margin-bottom: 28rpx;
}

.info-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  font-size: 26rpx;
  color: var(--color-text-secondary);
}

.match-item-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24rpx;
  padding-top: 28rpx;
  border-top: 2rpx solid var(--color-divider);
}

.progress-section {
  flex: 1;
}

.progress-bar {
  height: 12rpx;
  background: var(--color-bg-input);
  border-radius: 6rpx;
  overflow: hidden;
  margin-bottom: 12rpx;
}

.progress-fill {
  height: 100%;
  border-radius: 6rpx;
  transition: width 0.6s ease;
}

.progress-label {
  font-size: 24rpx;
  color: var(--color-text-muted);
}

.progress-count {
  color: var(--color-primary);
  font-weight: 700;
}

.guest-text {
  color: var(--color-text-muted);
}

/* FAB */
.fab-btn {
  position: fixed;
  right: 40rpx;
  bottom: calc(env(safe-area-inset-bottom) + 140rpx);
  width: 112rpx;
  height: 112rpx;
  border-radius: 50%;
  background: var(--gradient-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8rpx 40rpx rgba(16, 185, 129, 0.4);
  z-index: 100;
  animation: pulse-glow 3s infinite;
}

/* Empty */
.empty-state {
  text-align: center;
  padding: 120rpx 40rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.empty-icon {
  font-size: 112rpx;
  margin-bottom: 32rpx;
}

.empty-text {
  font-size: 34rpx;
  color: var(--color-text-secondary);
  font-weight: 600;
}

.empty-sub {
  font-size: 26rpx;
  color: var(--color-text-muted);
  margin-top: 8rpx;
}

.empty-btn {
  margin-top: 48rpx;
  width: 280rpx;
}

.load-more {
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 32rpx 0;
}

.finished-text {
  font-size: 24rpx;
  color: var(--color-text-muted);
}

.stats-status-badge {
  font-size: 22rpx;
  font-weight: 600;
  padding: 6rpx 20rpx;
  border-radius: 40rpx;
  border: 3rpx solid;
  display: inline-flex;
  align-items: center;
}

.stats-status-badge.recorded {
  background: rgba(16, 185, 129, 0.12);
  color: var(--color-primary);
  border-color: var(--color-primary);
}

.stats-status-badge.pending {
  background: rgba(245, 158, 11, 0.12);
  color: var(--color-accent);
  border-color: var(--color-accent);
}
</style>
