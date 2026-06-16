<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useMatchStatsRecorder } from './hooks/useMatchStatsRecorder'

const router = useRouter()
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
} = useMatchStatsRecorder()

function goBack() {
  router.back()
}
</script>

<template>
  <div class="stats-record-page">
    <van-nav-bar
      title="记录数据"
      left-arrow
      :border="false"
      class="custom-navbar"
      @click-left="goBack"
    />

    <div class="page-content">
      <div class="match-title-bar glass-card">
        <van-icon name="chart-trending-o" size="18" color="var(--color-primary)" />
        <span>{{ matchTitle }}</span>
      </div>

      <van-loading v-if="loading" class="page-loading" size="24px" color="var(--color-primary)">
        加载中...
      </van-loading>

      <div v-else-if="statsForm.length === 0" class="empty-state">
        <van-icon name="warning-o" size="48" color="var(--color-text-muted)" />
        <p>暂无已确认的参赛球员</p>
      </div>

      <div v-else class="stats-list">
        <div class="list-header">
          <span class="lh-player">球员</span>
          <span class="lh-stat">进球</span>
          <span class="lh-stat">助攻</span>
        </div>

        <div
          v-for="(item, index) in statsForm"
          :key="item.user_id"
          class="stats-row glass-card"
        >
          <!-- Player info -->
          <div class="sr-player">
            <div class="sr-avatar">
              {{ (item.nickname || 'U').charAt(0) }}
            </div>
            <div class="sr-info">
              <span class="sr-name">{{ item.nickname }}</span>
              <span v-if="item.position" class="sr-position">{{ item.position }}</span>
            </div>
          </div>

          <!-- Goals -->
          <div class="sr-counter">
            <button
              class="counter-btn minus"
              :disabled="item.goals <= 0"
              @click="decrementGoals(index)"
            >−</button>
            <span class="counter-value" :class="{ highlighted: item.goals > 0 }">
              {{ item.goals }}
            </span>
            <button class="counter-btn plus" @click="incrementGoals(index)">+</button>
          </div>

          <!-- Assists -->
          <div class="sr-counter">
            <button
              class="counter-btn minus"
              :disabled="item.assists <= 0"
              @click="decrementAssists(index)"
            >−</button>
            <span class="counter-value" :class="{ highlighted: item.assists > 0 }">
              {{ item.assists }}
            </span>
            <button class="counter-btn plus" @click="incrementAssists(index)">+</button>
          </div>
        </div>
      </div>

      <!-- Submit -->
      <van-button
        v-if="statsForm.length > 0"
        block
        :loading="submitting"
        loading-text="保存中..."
        class="submit-btn gradient-btn"
        @click="submitStats"
      >
        ✅ 保存数据
      </van-button>

      <div style="height: 40px"></div>
    </div>
  </div>
</template>

<style scoped>
.stats-record-page {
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

.match-title-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 16px;
  margin-bottom: 16px;
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text);
}

.page-loading {
  display: flex;
  justify-content: center;
  padding: 60px 0;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 60px 20px;
  color: var(--color-text-muted);
  font-size: 14px;
}

/* Stats list */
.list-header {
  display: flex;
  align-items: center;
  padding: 8px 16px;
  margin-bottom: 8px;
}

.lh-player {
  flex: 1;
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-muted);
}

.lh-stat {
  width: 90px;
  text-align: center;
  font-size: 12px;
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
  padding: 12px 16px;
  margin-bottom: 8px;
}

/* Player cell */
.sr-player {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.sr-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--gradient-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 700;
  color: #fff;
  flex-shrink: 0;
}

.sr-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.sr-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sr-position {
  font-size: 11px;
  color: var(--color-text-muted);
}

/* Counter */
.sr-counter {
  width: 90px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.counter-btn {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: none;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
  flex-shrink: 0;
}

.counter-btn.minus {
  background: var(--color-bg-input);
  color: var(--color-text-secondary);
}

.counter-btn.minus:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.counter-btn.plus {
  background: var(--color-primary);
  color: #fff;
}

.counter-btn:active:not(:disabled) {
  transform: scale(0.9);
}

.counter-value {
  width: 24px;
  text-align: center;
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text-muted);
  transition: color 0.2s;
}

.counter-value.highlighted {
  color: var(--color-primary);
}

/* Submit */
.submit-btn {
  height: 50px !important;
  font-size: 17px !important;
  letter-spacing: 2px;
  margin-top: 20px;
  box-shadow: 0 4px 16px rgba(16, 185, 129, 0.3);
}

.submit-btn:active {
  transform: scale(0.98);
}
</style>
