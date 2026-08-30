<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useMatchList } from './hooks/useMatchList'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const userStore = useUserStore()
const {
  activeTab,
  matchList,
  loading,
  finished,
  refreshing,
  tabs,
  loadMore,
  onRefresh,
  onTabChange,
} = useMatchList()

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
  router.push(`/match/${id}`)
}

function goCreate() {
  router.push('/match/create')
}

function canRecordStats(match: any): boolean {
  const role = userStore.userInfo.role
  return role === 'admin' || role === 'editor' || match.creator_id === userStore.userInfo.id
}

onMounted(() => {
  loadMore()
})
</script>

<template>
  <div class="match-list-page">
    <!-- Pending Lock Screen -->
    <div v-if="userStore.userInfo.role === 'pending'" class="pending-lock">
      <van-empty image="network" description="账号待审核中" />
      <div class="pending-message">
        <p>您的账号已被记录，请联系队长或管理员通过审核。</p>
        <p>审核通过后，您将能够查看和报名比赛。</p>
      </div>
    </div>

    <!-- Regular Match List (Approved) -->
    <template v-else>
      <!-- Header -->
    <div class="page-header">
      <div class="header-bg-decor"></div>
      <h1 class="page-title">⚽ 比赛列表</h1>
      <p class="page-subtitle">找到适合你的比赛</p>
    </div>

    <!-- Tabs -->
    <div class="tabs-wrapper">
      <div class="tabs-scroll">
        <div
          v-for="(tab, idx) in tabs"
          :key="idx"
          class="tab-item"
          :class="{ active: activeTab === idx }"
          @click="activeTab = idx; onTabChange()"
        >
          {{ tab.label }}
        </div>
      </div>
    </div>

    <!-- List -->
    <van-pull-refresh
      v-model="refreshing"
      @refresh="onRefresh"
      success-text="刷新成功"
      class="list-container"
    >
      <van-list
        v-model:loading="loading"
        :finished="finished"
        finished-text="没有更多了"
        @load="loadMore"
      >
        <div v-if="!loading && matchList.length === 0 && finished" class="empty-state">
          <div class="empty-icon">🏟️</div>
          <p class="empty-text">暂无比赛</p>
          <p v-if="userStore.userInfo.role !== 'member'" class="empty-sub">快去发起一场比赛吧！</p>
          <van-button v-if="userStore.userInfo.role !== 'member'" class="gradient-btn empty-btn" @click="goCreate">
            发起比赛
          </van-button>
        </div>

        <div
          v-for="match in matchList"
          :key="match.id"
          class="match-item glass-card"
          @click="goDetail(match.id)"
        >
          <div class="match-item-top">
            <h3 class="match-item-title">{{ match.title }}</h3>
            <div class="match-tags-container" style="display: flex; gap: 8px; align-items: center;">
              <span v-if="(match.status === 'closed' || match.status === 'completed') && canRecordStats(match) && match.has_stats" class="stats-status-badge recorded">
                数据已录入
              </span>
              <span v-if="(match.status === 'closed' || match.status === 'completed') && canRecordStats(match) && !match.has_stats" class="stats-status-badge pending">
                未录入数据
              </span>
              <van-tag
                :type="getStatusType(match.status)"
                round
                class="match-tag"
              >
                {{ getStatusText(match.status) }}
              </van-tag>
            </div>
          </div>

          <div class="match-item-info">
            <div class="info-row">
              <van-icon name="clock-o" size="15" color="var(--color-primary)" />
              <span>{{ formatDate(match.match_date) }}</span>
            </div>
            <div class="info-row">
              <van-icon name="location-o" size="15" color="var(--color-accent)" />
              <span>{{ match.location }}</span>
            </div>
            <div class="info-row" v-if="match.cost_per_person > 0">
              <van-icon name="gold-coin-o" size="15" color="#FBBF24" />
              <span>¥{{ match.cost_per_person }}/人</span>
            </div>
          </div>

          <div class="match-item-footer">
            <div class="progress-section">
              <div class="progress-bar">
                <div
                  class="progress-fill"
                  :style="{
                    width: `${Math.min(((match.confirmed_count + (match.guests_count || 0)) / match.max_players) * 100, 100)}%`,
                    background: (match.confirmed_count + (match.guests_count || 0)) >= match.max_players ? 'var(--gradient-accent)' : 'var(--gradient-primary)',
                  }"
                ></div>
              </div>
              <span class="progress-label">
                <span class="progress-count">{{ match.confirmed_count + (match.guests_count || 0) }}</span>
                /{{ match.max_players }} 人已报名 <span v-if="match.guests_count" class="guest-text">(含{{ match.guests_count }}名外挂)</span>
              </span>
            </div>
            <van-icon name="arrow" size="16" color="var(--color-text-muted)" />
          </div>
        </div>
      </van-list>
    </van-pull-refresh>

    <!-- FAB -->
    <div v-if="userStore.userInfo.role !== 'member'" class="fab-btn" @click="goCreate">
      <van-icon name="plus" size="26" color="#fff" />
    </div>

    </template>

    <!-- Bottom padding -->
    <div style="height: 80px"></div>
  </div>
</template>

<style scoped>
.match-list-page {
  min-height: 100vh;
  background: var(--color-bg);
}

.pending-lock {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 80vh;
  padding: 24px;
}

.pending-message {
  margin-top: 24px;
  text-align: center;
  color: var(--color-text-secondary);
  font-size: 15px;
  line-height: 1.6;
}

/* Header */
.page-header {
  position: relative;
  padding: 20px 20px 16px;
  padding-top: calc(env(safe-area-inset-top) + 20px);
  overflow: hidden;
}

.header-bg-decor {
  position: absolute;
  top: -60px;
  right: -40px;
  width: 160px;
  height: 160px;
  background: var(--color-primary);
  border-radius: 50%;
  opacity: 0.06;
  filter: blur(40px);
}

.page-title {
  font-size: 26px;
  font-weight: 800;
  color: var(--color-text);
}

.page-subtitle {
  font-size: 14px;
  color: var(--color-text-muted);
  margin-top: 4px;
}

/* Tabs */
.tabs-wrapper {
  padding: 0 20px 12px;
}

.tabs-scroll {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.tabs-scroll::-webkit-scrollbar {
  display: none;
}

.tab-item {
  padding: 8px 18px;
  border-radius: 20px;
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-muted);
  background: var(--color-bg-card);
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.3s ease;
  border: 1px solid transparent;
}

.tab-item.active {
  color: #fff;
  background: var(--gradient-primary);
  border-color: var(--color-primary);
  box-shadow: 0 2px 12px rgba(16, 185, 129, 0.3);
}

/* List */
.list-container {
  padding: 0 20px;
}

.match-item {
  padding: 18px;
  margin-bottom: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.match-item:active {
  transform: scale(0.98);
}

.match-item-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 12px;
}

.match-item-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text);
  flex: 1;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.match-tag {
  flex-shrink: 0;
}

.match-item-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 14px;
}

.info-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--color-text-secondary);
}

.match-item-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 14px;
  border-top: 1px solid var(--color-divider);
}

.progress-section {
  flex: 1;
}

.progress-bar {
  height: 6px;
  background: var(--color-bg-input);
  border-radius: 3px;
  overflow: hidden;
  margin-bottom: 6px;
}

.progress-fill {
  height: 100%;
  border-radius: 3px;
  transition: width 0.6s ease;
}

.progress-label {
  font-size: 12px;
  color: var(--color-text-muted);
}

.progress-count {
  color: var(--color-primary);
  font-weight: 700;
}

/* FAB */
.fab-btn {
  position: fixed;
  right: 20px;
  bottom: 80px;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: var(--gradient-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 20px rgba(16, 185, 129, 0.4);
  cursor: pointer;
  z-index: 100;
  transition: all 0.3s ease;
  animation: pulse-glow 3s infinite;
}

.fab-btn:active {
  transform: scale(0.9);
}

/* Empty */
.empty-state {
  text-align: center;
  padding: 60px 20px;
}

.empty-icon {
  font-size: 56px;
  margin-bottom: 16px;
}

.empty-text {
  font-size: 17px;
  color: var(--color-text-secondary);
  font-weight: 600;
}

.empty-sub {
  font-size: 13px;
  color: var(--color-text-muted);
  margin-top: 4px;
}

.empty-btn {
  margin-top: 24px;
  width: 140px;
  height: 40px !important;
  font-size: 14px !important;
}

.stats-status-badge {
  font-size: 11px;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 20px;
  border: 1.5px solid;
  display: inline-flex;
  align-items: center;
}

.stats-status-badge.recorded {
  background: rgba(16, 185, 129, 0.12) !important;
  color: var(--color-primary) !important;
  border-color: var(--color-primary) !important;
}

.stats-status-badge.pending {
  background: rgba(245, 158, 11, 0.12) !important;
  color: var(--color-accent) !important;
  border-color: var(--color-accent) !important;
}
</style>
