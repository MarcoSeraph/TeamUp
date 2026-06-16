<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { useHome } from './hooks/useHome'

const router = useRouter()
const userStore = useUserStore()
const { stats, upcomingMatches, loading, loadData } = useHome()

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
    full: 'var(--color-warning)',
    closed: 'var(--color-text-muted)',
    completed: 'var(--color-text-muted)',
    cancelled: 'var(--color-danger)',
  }
  return map[status] || 'var(--color-text-muted)'
}

function goMatchDetail(id: number) {
  router.push(`/match/${id}`)
}

function goCreateMatch() {
  router.push('/match/create')
}

function goMatchList() {
  router.push('/match')
}

onMounted(() => {
  loadData()
})
</script>

<template>
  <div class="home-page">
    <!-- Pending Lock Screen -->
    <div v-if="userStore.userInfo?.role === 'pending'" class="pending-lock">
      <van-empty image="network" description="账号待审核中" />
      <div class="pending-message">
        <p>您的账号已被记录，请联系队长或管理员通过审核。</p>
        <p>审核通过后，您将能够查看和报名比赛。</p>
      </div>
    </div>

    <!-- Regular Home Page (Approved) -->
    <div v-else class="home-content">
      <!-- Header -->
    <div class="home-header">
      <div class="header-bg"></div>
      <div class="header-content">
        <div class="greeting-section">
          <p class="greeting-text">{{ getGreeting() }} 👋</p>
          <h1 class="user-name">{{ userStore.userInfo?.nickname || '球友' }}</h1>
        </div>
        <div class="header-avatar" @click="$router.push('/profile')">
          <div class="avatar-ring">
            <div class="avatar-inner">
              {{ (userStore.userInfo?.nickname || 'U').charAt(0) }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Stats Cards -->
    <div class="stats-section">
      <div class="stats-grid">
        <div class="stat-card glass-card">
          <div class="stat-icon" style="background: rgba(16, 185, 129, 0.15)">
            <van-icon name="calendar-o" color="var(--color-primary)" size="22" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ stats.upcoming_count }}</span>
            <span class="stat-label">即将开始</span>
          </div>
        </div>

        <div class="stat-card glass-card">
          <div class="stat-icon" style="background: rgba(245, 158, 11, 0.15)">
            <van-icon name="completed" color="var(--color-accent)" size="22" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ stats.my_signups }}</span>
            <span class="stat-label">我的报名</span>
          </div>
        </div>

        <div class="stat-card glass-card">
          <div class="stat-icon" style="background: rgba(99, 102, 241, 0.15)">
            <van-icon name="medal-o" color="#818CF8" size="22" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ stats.total_played }}</span>
            <span class="stat-label">参与场次</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Quick Actions -->
    <div class="quick-actions" :class="{ 'single-action': userStore.userInfo.role === 'member' }">
      <div v-if="userStore.userInfo.role !== 'member'" class="action-btn primary-action glass-card" @click="goCreateMatch">
        <div class="action-icon-wrap">
          <van-icon name="plus" size="24" color="#fff" />
        </div>
        <span class="action-text">发起比赛</span>
      </div>
      <div class="action-btn secondary-action glass-card" @click="goMatchList">
        <div class="action-icon-wrap accent">
          <van-icon name="search" size="24" color="#fff" />
        </div>
        <span class="action-text">查看全部</span>
      </div>
    </div>

    <!-- Upcoming Matches -->
    <div class="section">
      <div class="section-header">
        <h2 class="section-title">⚽ 近期比赛</h2>
        <span class="section-more" @click="goMatchList">查看全部 →</span>
      </div>

      <div v-if="loading" class="loading-state">
        <van-loading size="24" color="var(--color-primary)" />
        <span>加载中...</span>
      </div>

      <div v-else-if="upcomingMatches.length === 0" class="empty-state">
        <div class="empty-icon">🏟️</div>
        <p class="empty-text">暂无近期比赛</p>
        <p class="empty-sub">快去发起一场比赛吧！</p>
      </div>

      <div v-else class="match-scroll">
        <div
          v-for="match in upcomingMatches"
          :key="match.id"
          class="match-card glass-card"
          @click="goMatchDetail(match.id)"
        >
          <div class="match-card-header">
            <span
              class="match-status"
              :style="{ color: getStatusColor(match.status), borderColor: getStatusColor(match.status) }"
            >
              {{ getStatusText(match.status) }}
            </span>
          </div>
          <h3 class="match-title">{{ match.title }}</h3>
          <div class="match-info-row">
            <van-icon name="clock-o" size="14" color="var(--color-text-muted)" />
            <span>{{ formatDate(match.match_date) }}</span>
          </div>
          <div class="match-info-row">
            <van-icon name="location-o" size="14" color="var(--color-text-muted)" />
            <span>{{ match.location }}</span>
          </div>
          <div class="match-progress">
            <div class="progress-bar">
              <div
                class="progress-fill"
                :style="{
                  width: `${(match.confirmed_count / match.max_players) * 100}%`,
                  background: match.confirmed_count >= match.max_players ? 'var(--gradient-accent)' : 'var(--gradient-primary)',
                }"
              ></div>
            </div>
            <span class="progress-text">
              {{ match.confirmed_count }}/{{ match.max_players }} 人
            </span>
          </div>
        </div>
      </div>
    </div>
    </div>

    <!-- Bottom padding for tabbar -->
    <div style="height: 80px"></div>
  </div>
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

.home-header {
  position: relative;
  padding: 16px 20px 24px;
  overflow: hidden;
}

.header-bg {
  position: absolute;
  inset: 0;
  background: var(--gradient-hero);
  border-bottom-left-radius: 24px;
  border-bottom-right-radius: 24px;
}

.header-bg::after {
  content: '';
  position: absolute;
  top: -50%;
  right: -20%;
  width: 200px;
  height: 200px;
  background: var(--color-primary);
  border-radius: 50%;
  opacity: 0.08;
  filter: blur(40px);
}

.header-content {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: env(safe-area-inset-top);
}

.greeting-text {
  font-size: 14px;
  color: var(--color-text-secondary);
  margin-bottom: 4px;
}

.user-name {
  font-size: 24px;
  font-weight: 700;
  color: var(--color-text);
}

.avatar-ring {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  padding: 2px;
  background: var(--gradient-primary);
}

.avatar-inner {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: var(--color-bg-card);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 700;
  color: var(--color-primary);
}

/* Stats */
.stats-section {
  padding: 0 20px;
  margin-top: -8px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.stat-card {
  padding: 16px 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  transition: transform 0.2s;
}

.stat-card:active {
  transform: scale(0.96);
}

.stat-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stat-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.stat-value {
  font-size: 22px;
  font-weight: 700;
  color: var(--color-text);
}

.stat-label {
  font-size: 11px;
  color: var(--color-text-muted);
}

/* Quick Actions */
.quick-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  padding: 20px;
}

.quick-actions.single-action {
  grid-template-columns: 1fr;
}

.action-btn {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  cursor: pointer;
  transition: all 0.2s;
}

.action-btn:active {
  transform: scale(0.97);
}

.action-icon-wrap {
  width: 44px;
  height: 44px;
  border-radius: 12px;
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
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
}

/* Section */
.section {
  padding: 0 20px 20px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.section-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text);
}

.section-more {
  font-size: 13px;
  color: var(--color-primary);
  font-weight: 500;
  cursor: pointer;
}

/* Match Cards Scroll */
.match-scroll {
  display: flex;
  gap: 14px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  padding-bottom: 4px;
  -webkit-overflow-scrolling: touch;
}

.match-scroll::-webkit-scrollbar {
  display: none;
}

.match-card {
  min-width: 260px;
  max-width: 280px;
  padding: 18px;
  scroll-snap-align: start;
  flex-shrink: 0;
  cursor: pointer;
  transition: all 0.2s;
}

.match-card:active {
  transform: scale(0.97);
}

.match-card-header {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 8px;
}

.match-status {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border: 1px solid;
  border-radius: 20px;
}

.match-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text);
  margin-bottom: 12px;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.match-info-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--color-text-secondary);
  margin-bottom: 6px;
}

.match-progress {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}

.progress-bar {
  flex: 1;
  height: 6px;
  background: var(--color-bg-input);
  border-radius: 3px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  border-radius: 3px;
  transition: width 0.6s ease;
}

.progress-text {
  font-size: 12px;
  color: var(--color-text-muted);
  font-weight: 600;
  white-space: nowrap;
}

/* Loading & Empty */
.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 40px 0;
  color: var(--color-text-muted);
  font-size: 14px;
}

.empty-state {
  text-align: center;
  padding: 40px 0;
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 12px;
}

.empty-text {
  font-size: 16px;
  color: var(--color-text-secondary);
  font-weight: 600;
}

.empty-sub {
  font-size: 13px;
  color: var(--color-text-muted);
  margin-top: 4px;
}
</style>
