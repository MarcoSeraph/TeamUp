<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useMatchStatsRecorder } from '@/views/admin/hooks/useMatchStatsRecorder'

const matchIdRef = ref(0)
const {
  matchTitle,
  loading,
  submitting,
  statsForm,
  incrementGoals,
  decrementGoals,
  incrementAssists,
  decrementAssists,
  submitStats,
} = useMatchStatsRecorder(matchIdRef)

onLoad((options) => {
  matchIdRef.value = Number(options?.id || 0)
})
</script>

<template>
  <view class="stats-record-page">
    <view class="page-content">
      <view class="match-title-bar glass-card">
        <wd-icon name="chart-bar" size="18px" color="var(--color-primary)" />
        <text>{{ matchTitle }}</text>
      </view>

      <wd-loading v-if="loading" custom-class="page-loading" />

      <view v-else-if="statsForm.length === 0" class="empty-state">
        <wd-icon name="warn-bold" size="48px" color="var(--color-text-muted)" />
        <text>暂无已确认的参赛球员</text>
      </view>

      <view v-else class="stats-list">
        <view class="list-header">
          <text class="lh-player">球员</text>
          <text class="lh-stat">进球</text>
          <text class="lh-stat">助攻</text>
        </view>

        <view v-for="(item, index) in statsForm" :key="item.user_id" class="stats-row glass-card">
          <!-- Player info -->
          <view class="sr-player">
            <view class="sr-avatar">
              <text>{{ (item.nickname || 'U').charAt(0) }}</text>
            </view>
            <view class="sr-info">
              <text class="sr-name">{{ item.nickname }}</text>
              <text v-if="item.position" class="sr-position">{{ item.position }}</text>
            </view>
          </view>

          <!-- Goals -->
          <view class="sr-counter">
            <view
              class="counter-btn minus"
              :class="{ disabled: item.goals <= 0 }"
              @click="item.goals > 0 && decrementGoals(index)"
            >
              <text>−</text>
            </view>
            <text class="counter-value" :class="{ highlighted: item.goals > 0 }">
              {{ item.goals }}
            </text>
            <view class="counter-btn plus" @click="incrementGoals(index)">
              <text>+</text>
            </view>
          </view>

          <!-- Assists -->
          <view class="sr-counter">
            <view
              class="counter-btn minus"
              :class="{ disabled: item.assists <= 0 }"
              @click="item.assists > 0 && decrementAssists(index)"
            >
              <text>−</text>
            </view>
            <text class="counter-value" :class="{ highlighted: item.assists > 0 }">
              {{ item.assists }}
            </text>
            <view class="counter-btn plus" @click="incrementAssists(index)">
              <text>+</text>
            </view>
          </view>
        </view>
      </view>

      <!-- Submit -->
      <wd-button
        v-if="statsForm.length > 0"
        block
        :loading="submitting"
        loading-text="保存中..."
        custom-class="submit-btn gradient-btn"
        @click="submitStats"
      >
        ✅ 保存数据
      </wd-button>

      <view class="bottom-spacer"></view>
    </view>
  </view>
</template>

<style scoped>
.stats-record-page {
  min-height: 100vh;
  background: var(--color-bg);
}

.page-content {
  padding: 32rpx 40rpx;
}

.match-title-bar {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 28rpx 32rpx;
  margin-bottom: 32rpx;
  font-size: 30rpx;
  font-weight: 600;
  color: var(--color-text);
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24rpx;
  padding: 120rpx 40rpx;
  color: var(--color-text-muted);
  font-size: 28rpx;
}

/* Stats list */
.list-header {
  display: flex;
  align-items: center;
  padding: 16rpx 32rpx;
  margin-bottom: 16rpx;
}

.lh-player {
  flex: 1;
  font-size: 24rpx;
  font-weight: 600;
  color: var(--color-text-muted);
}

.lh-stat {
  width: 180rpx;
  text-align: center;
  font-size: 24rpx;
  font-weight: 600;
  color: var(--color-text-muted);
}

.stats-list {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.stats-row {
  display: flex;
  align-items: center;
  padding: 24rpx 32rpx;
  margin-bottom: 16rpx;
}

/* Player cell */
.sr-player {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 20rpx;
  min-width: 0;
}

.sr-avatar {
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  background: var(--gradient-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28rpx;
  font-weight: 700;
  color: var(--color-text-inverse);
  flex-shrink: 0;
}

.sr-info {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  min-width: 0;
}

.sr-name {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sr-position {
  font-size: 22rpx;
  color: var(--color-text-muted);
}

/* Counter */
.sr-counter {
  width: 180rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
}

.counter-btn {
  width: 56rpx;
  height: 56rpx;
  border-radius: 50%;
  font-size: 32rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.counter-btn.minus {
  background: var(--color-bg-input);
  color: var(--color-text-secondary);
}

.counter-btn.minus.disabled {
  opacity: 0.3;
}

.counter-btn.plus {
  background: var(--gradient-primary);
  color: var(--color-text-inverse);
}

.counter-btn:active {
  transform: scale(0.9);
}

.counter-value {
  width: 48rpx;
  text-align: center;
  font-size: 32rpx;
  font-weight: 700;
  color: var(--color-text-muted);
}

.counter-value.highlighted {
  color: var(--color-primary);
}

.bottom-spacer {
  height: 80rpx;
}
</style>

<style lang="scss">
.page-loading {
  display: flex;
  justify-content: center;
  padding: 120rpx 0;
}
</style>
