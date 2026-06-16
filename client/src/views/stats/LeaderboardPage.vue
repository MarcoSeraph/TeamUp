<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useLeaderboards } from './hooks/useLeaderboards'
import PlayerStatsDetail from '@/components/PlayerStatsDetail.vue'

const router = useRouter()
const {
  activeTab,
  activeFilter,
  loading,
  totalMatches,
  goalsRank,
  assistsRank,
  attendanceRank,
  tabs,
  filters,
  fetchLeaderboards,
  getMedalEmoji,
} = useLeaderboards()

// Player stats detail popup
const showStatsDetail = ref(false)
const selectedPlayerId = ref(0)
const selectedPlayerName = ref('')

function openPlayerDetail(userId: number, nickname: string) {
  selectedPlayerId.value = userId
  selectedPlayerName.value = nickname
  showStatsDetail.value = true
}

function goBack() {
  router.back()
}
</script>

<template>
  <div class="leaderboard-page">
    <van-nav-bar
      title="数据排行"
      left-arrow
      :border="false"
      class="custom-navbar"
      @click-left="goBack"
    />

    <div class="page-content">
      <!-- Tab bar -->
      <div class="tab-bar">
        <div
          v-for="tab in tabs"
          :key="tab.key"
          class="tab-item"
          :class="{ active: activeTab === tab.key }"
          @click="activeTab = tab.key"
        >
          <span class="tab-icon">{{ tab.icon }}</span>
          <span class="tab-label">{{ tab.label }}</span>
        </div>
      </div>

      <!-- Filter bar -->
      <div class="filter-bar">
        <div
          v-for="f in filters"
          :key="f.key"
          class="filter-chip"
          :class="{ active: activeFilter === f.key }"
          @click="activeFilter = f.key"
        >
          {{ f.label }}
        </div>
      </div>

      <!-- Total matches info -->
      <div class="total-info">
        <span>共 {{ totalMatches }} 场比赛</span>
      </div>

      <!-- Loading -->
      <van-loading v-if="loading" class="page-loading" size="24px" color="var(--color-primary)">
        加载中...
      </van-loading>

      <!-- Goals Tab -->
      <div v-else-if="activeTab === 'goals'">
        <div v-if="goalsRank.length === 0" class="empty-state">
          <p>暂无进球数据</p>
        </div>
        <div v-else class="rank-list">
          <div
            v-for="(item, index) in goalsRank"
            :key="item.user_id"
            class="rank-item glass-card clickable"
            :class="{ 'rank-top': index < 3 }"
            @click="openPlayerDetail(item.user_id, item.nickname)"
          >
            <span class="rank-index">
              <template v-if="index < 3">{{ getMedalEmoji(index) }}</template>
              <template v-else>{{ index + 1 }}</template>
            </span>
            <div class="rank-avatar">
              {{ (item.nickname || 'U').charAt(0) }}
            </div>
            <div class="rank-info">
              <span class="rank-name">{{ item.nickname }}</span>
              <span v-if="item.position" class="rank-position">{{ item.position }}</span>
            </div>
            <div class="rank-value">
              <span class="rv-number">{{ item.total_goals }}</span>
              <span class="rv-unit">球</span>
            </div>
            <van-icon name="arrow" size="14" color="var(--color-text-muted)" class="rank-arrow" />
          </div>
        </div>
      </div>

      <!-- Assists Tab -->
      <div v-else-if="activeTab === 'assists'">
        <div v-if="assistsRank.length === 0" class="empty-state">
          <p>暂无助攻数据</p>
        </div>
        <div v-else class="rank-list">
          <div
            v-for="(item, index) in assistsRank"
            :key="item.user_id"
            class="rank-item glass-card clickable"
            :class="{ 'rank-top': index < 3 }"
            @click="openPlayerDetail(item.user_id, item.nickname)"
          >
            <span class="rank-index">
              <template v-if="index < 3">{{ getMedalEmoji(index) }}</template>
              <template v-else>{{ index + 1 }}</template>
            </span>
            <div class="rank-avatar">
              {{ (item.nickname || 'U').charAt(0) }}
            </div>
            <div class="rank-info">
              <span class="rank-name">{{ item.nickname }}</span>
              <span v-if="item.position" class="rank-position">{{ item.position }}</span>
            </div>
            <div class="rank-value">
              <span class="rv-number">{{ item.total_assists }}</span>
              <span class="rv-unit">次</span>
            </div>
            <van-icon name="arrow" size="14" color="var(--color-text-muted)" class="rank-arrow" />
          </div>
        </div>
      </div>

      <!-- Attendance Tab -->
      <div v-else-if="activeTab === 'attendance'">
        <div v-if="attendanceRank.length === 0" class="empty-state">
          <p>暂无出勤数据</p>
        </div>
        <div v-else class="rank-list">
          <div
            v-for="(item, index) in attendanceRank"
            :key="item.user_id"
            class="rank-item glass-card"
            :class="{ 'rank-top': index < 3 }"
          >
            <span class="rank-index">
              <template v-if="index < 3">{{ getMedalEmoji(index) }}</template>
              <template v-else>{{ index + 1 }}</template>
            </span>
            <div class="rank-avatar">
              {{ (item.nickname || 'U').charAt(0) }}
            </div>
            <div class="rank-info">
              <span class="rank-name">{{ item.nickname }}</span>
              <span class="rank-sub">{{ item.attended }} 场 · {{ item.attendance_rate }}%</span>
            </div>
            <div class="rank-value">
              <span class="rv-number">{{ item.attendance_rate }}%</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div style="height: 80px"></div>

    <!-- Player Stats Detail Popup -->
    <PlayerStatsDetail
      v-model:show="showStatsDetail"
      :user-id="selectedPlayerId"
      :nickname="selectedPlayerName"
    />
  </div>
</template>

<style scoped>
.leaderboard-page {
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

/* Tab Bar */
.tab-bar {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
}

.tab-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 12px 8px;
  border-radius: var(--radius-md);
  background: var(--glass-bg);
  backdrop-filter: blur(12px);
  border: 1.5px solid transparent;
  cursor: pointer;
  transition: all 0.25s ease;
}

.tab-item.active {
  background: rgba(16, 185, 129, 0.1);
  border-color: var(--color-primary);
  box-shadow: 0 2px 12px rgba(16, 185, 129, 0.15);
}

.tab-icon {
  font-size: 20px;
}

.tab-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-secondary);
}

.tab-item.active .tab-label {
  color: var(--color-primary);
}

/* Filter Bar */
.filter-bar {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.filter-chip {
  padding: 6px 14px;
  border-radius: 16px;
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-muted);
  background: var(--color-bg-input);
  cursor: pointer;
  transition: all 0.2s;
}

.filter-chip.active {
  background: var(--color-primary);
  color: #fff;
  box-shadow: 0 2px 8px rgba(16, 185, 129, 0.3);
}

/* Total Info */
.total-info {
  font-size: 12px;
  color: var(--color-text-muted);
  margin-bottom: 12px;
  padding-left: 2px;
}

/* Loading */
.page-loading {
  display: flex;
  justify-content: center;
  padding: 60px 0;
}

/* Empty */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 60px 20px;
  color: var(--color-text-muted);
  font-size: 14px;
}

/* Rank List */
.rank-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rank-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  transition: transform 0.2s;
}

.rank-item.rank-top {
  border-left: 3px solid var(--color-primary);
}

.rank-index {
  width: 28px;
  text-align: center;
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text-muted);
  flex-shrink: 0;
}

.rank-top .rank-index {
  font-size: 20px;
}

.rank-avatar {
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

.rank-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.rank-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank-position {
  font-size: 11px;
  color: var(--color-text-muted);
}

.rank-sub {
  font-size: 11px;
  color: var(--color-text-muted);
}

.rank-value {
  display: flex;
  align-items: baseline;
  gap: 2px;
  flex-shrink: 0;
}

.rv-number {
  font-size: 20px;
  font-weight: 800;
  color: var(--color-primary);
}

.rv-unit {
  font-size: 11px;
  color: var(--color-text-muted);
  font-weight: 500;
}

.rank-item.clickable {
  cursor: pointer;
}

.rank-item.clickable:active {
  transform: scale(0.97);
}

.rank-arrow {
  flex-shrink: 0;
  margin-left: 4px;
}
</style>
