<script setup lang="ts">
import { ref } from 'vue'
import { useLeaderboards } from '@/views/stats/hooks/useLeaderboards'
import PlayerStatsDetail from '@/components/PlayerStatsDetail.vue'
import CustomNavbar from '@/components/CustomNavbar.vue'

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
</script>

<template>
  <view class="leaderboard-page">
    <CustomNavbar title="数据" />
    <view class="page-content">
      <!-- Tab bar -->
      <view class="tab-bar">
        <view
          v-for="tab in tabs"
          :key="tab.key"
          class="tab-item"
          :class="{ active: activeTab === tab.key }"
          @click="activeTab = tab.key"
        >
          <text class="tab-icon">{{ tab.icon }}</text>
          <text class="tab-label">{{ tab.label }}</text>
        </view>
      </view>

      <!-- Filter bar -->
      <view class="filter-bar">
        <view
          v-for="f in filters"
          :key="f.key"
          class="filter-chip"
          :class="{ active: activeFilter === f.key }"
          @click="activeFilter = f.key"
        >
          {{ f.label }}
        </view>
      </view>

      <!-- Total matches info -->
      <view class="total-info">
        <text>共 {{ totalMatches }} 场比赛</text>
      </view>

      <!-- Loading -->
      <view v-if="loading" class="page-loading">
        <wd-loading size="24px" color="var(--color-primary)" />
        <text>加载中...</text>
      </view>

      <!-- Goals Tab -->
      <view v-else-if="activeTab === 'goals'">
        <view v-if="goalsRank.length === 0" class="empty-state">
          <text>暂无进球数据</text>
        </view>
        <view v-else class="rank-list">
          <view
            v-for="(item, index) in goalsRank"
            :key="item.user_id"
            class="rank-item glass-card clickable"
            :class="{ 'rank-top': index < 3 }"
            @click="openPlayerDetail(item.user_id, item.nickname)"
          >
            <text class="rank-index">{{ index < 3 ? getMedalEmoji(index) : index + 1 }}</text>
            <view class="rank-avatar">
              <text>{{ (item.nickname || 'U').charAt(0) }}</text>
            </view>
            <view class="rank-info">
              <text class="rank-name">{{ item.nickname }}</text>
              <text v-if="item.position" class="rank-position">{{ item.position }}</text>
            </view>
            <view class="rank-value">
              <text class="rv-number">{{ item.total_goals }}</text>
              <text class="rv-unit">球</text>
            </view>
            <wd-icon name="arrow-right" size="14px" color="var(--color-text-muted)" custom-class="rank-arrow" />
          </view>
        </view>
      </view>

      <!-- Assists Tab -->
      <view v-else-if="activeTab === 'assists'">
        <view v-if="assistsRank.length === 0" class="empty-state">
          <text>暂无助攻数据</text>
        </view>
        <view v-else class="rank-list">
          <view
            v-for="(item, index) in assistsRank"
            :key="item.user_id"
            class="rank-item glass-card clickable"
            :class="{ 'rank-top': index < 3 }"
            @click="openPlayerDetail(item.user_id, item.nickname)"
          >
            <text class="rank-index">{{ index < 3 ? getMedalEmoji(index) : index + 1 }}</text>
            <view class="rank-avatar">
              <text>{{ (item.nickname || 'U').charAt(0) }}</text>
            </view>
            <view class="rank-info">
              <text class="rank-name">{{ item.nickname }}</text>
              <text v-if="item.position" class="rank-position">{{ item.position }}</text>
            </view>
            <view class="rank-value">
              <text class="rv-number">{{ item.total_assists }}</text>
              <text class="rv-unit">次</text>
            </view>
            <wd-icon name="arrow-right" size="14px" color="var(--color-text-muted)" custom-class="rank-arrow" />
          </view>
        </view>
      </view>

      <!-- Attendance Tab -->
      <view v-else-if="activeTab === 'attendance'">
        <view v-if="attendanceRank.length === 0" class="empty-state">
          <text>暂无出勤数据</text>
        </view>
        <view v-else class="rank-list">
          <view
            v-for="(item, index) in attendanceRank"
            :key="item.user_id"
            class="rank-item glass-card"
            :class="{ 'rank-top': index < 3 }"
          >
            <text class="rank-index">{{ index < 3 ? getMedalEmoji(index) : index + 1 }}</text>
            <view class="rank-avatar">
              <text>{{ (item.nickname || 'U').charAt(0) }}</text>
            </view>
            <view class="rank-info">
              <text class="rank-name">{{ item.nickname }}</text>
              <text class="rank-sub">{{ item.attended }} 场 · {{ item.attendance_rate }}%</text>
            </view>
            <view class="rank-value">
              <text class="rv-number">{{ item.attendance_rate }}%</text>
            </view>
          </view>
        </view>
      </view>
    </view>

    <view class="bottom-spacer"></view>

    <!-- Player Stats Detail Popup -->
    <PlayerStatsDetail
      v-model:show="showStatsDetail"
      :user-id="selectedPlayerId"
      :nickname="selectedPlayerName"
    />
  </view>
</template>

<style scoped>
.leaderboard-page {
  min-height: 100vh;
  background: var(--color-bg);
}

.bottom-spacer {
  height: 40rpx;
}

.page-content {
  padding: 32rpx 40rpx;
}

/* Tab Bar */
.tab-bar {
  display: flex;
  gap: 16rpx;
  margin-bottom: 28rpx;
}

.tab-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
  padding: 24rpx 16rpx;
  border-radius: var(--radius-md);
  background: var(--color-bg-card);
  border: 3rpx solid var(--color-border);
  box-shadow: var(--shadow-card);
}

.tab-item.active {
  background: var(--color-primary-soft);
  border-color: var(--color-primary);
  box-shadow: var(--shadow-primary);
}

.tab-icon {
  font-size: 40rpx;
}

.tab-label {
  font-size: 24rpx;
  font-weight: 600;
  color: var(--color-text-secondary);
}

.tab-item.active .tab-label {
  color: var(--color-primary);
}

/* Filter Bar */
.filter-bar {
  display: flex;
  gap: 16rpx;
  margin-bottom: 24rpx;
}

.filter-chip {
  padding: 12rpx 28rpx;
  border-radius: 32rpx;
  font-size: 24rpx;
  font-weight: 600;
  color: var(--color-text-muted);
  background: var(--color-bg-input);
}

.filter-chip.active {
  background: var(--color-primary);
  color: var(--color-text-inverse);
  box-shadow: var(--shadow-primary);
}

/* Total Info */
.total-info {
  font-size: 24rpx;
  color: var(--color-text-muted);
  margin-bottom: 24rpx;
  padding-left: 4rpx;
}

/* Loading */
.page-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  padding: 120rpx 0;
  color: var(--color-text-muted);
  font-size: 28rpx;
}

/* Empty */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 120rpx 40rpx;
  color: var(--color-text-muted);
  font-size: 28rpx;
}

/* Rank List */
.rank-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.rank-item {
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 28rpx 32rpx;
}

.rank-item.rank-top {
  border-left: 6rpx solid var(--color-primary);
}

.rank-index {
  width: 56rpx;
  text-align: center;
  font-size: 32rpx;
  font-weight: 700;
  color: var(--color-text-muted);
  flex-shrink: 0;
}

.rank-top .rank-index {
  font-size: 40rpx;
}

.rank-avatar {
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

.rank-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.rank-name {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank-position {
  font-size: 22rpx;
  color: var(--color-text-muted);
}

.rank-sub {
  font-size: 22rpx;
  color: var(--color-text-muted);
}

.rank-value {
  display: flex;
  align-items: baseline;
  gap: 4rpx;
  flex-shrink: 0;
}

.rv-number {
  font-size: 40rpx;
  font-weight: 800;
  color: var(--color-primary);
}

.rv-unit {
  font-size: 22rpx;
  color: var(--color-text-muted);
  font-weight: 500;
}

.rank-arrow {
  flex-shrink: 0;
  margin-left: 8rpx;
}
</style>
