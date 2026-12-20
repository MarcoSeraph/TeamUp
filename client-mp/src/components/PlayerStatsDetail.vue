<script setup lang="ts">
import { ref, watch } from 'vue'
import { get } from '@/utils/request'

interface StatsRecord {
  match_id: number
  title: string
  match_date: string
  type: string
  goals: number
  assists: number
}

const props = defineProps<{
  show: boolean
  userId: number
  nickname: string
}>()

const emit = defineEmits<{
  (e: 'update:show', val: boolean): void
}>()

const loading = ref(false)
const records = ref<StatsRecord[]>([])

watch(
  () => props.show,
  async (visible) => {
    if (visible && props.userId) {
      loading.value = true
      try {
        const res = await get<StatsRecord[]>(`/stats/player/${props.userId}/details`)
        records.value = res.data || []
      } catch {
        records.value = []
      } finally {
        loading.value = false
      }
    }
  }
)

function formatDate(dateStr: string): string {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  const m = d.getMonth() + 1
  const day = d.getDate()
  const weekdays = ['日', '一', '二', '三', '四', '五', '六']
  return `${m}月${day}日 周${weekdays[d.getDay()]}`
}

function getTypeLabel(type: string): string {
  const map: Record<string, string> = {
    friendly: '友谊赛',
    league: '联赛',
    cup: '杯赛',
  }
  return map[type] || type
}

function getTypeColor(type: string): string {
  const map: Record<string, string> = {
    friendly: 'var(--color-primary)',
    league: 'var(--color-accent)',
    cup: 'var(--color-info)',
  }
  return map[type] || 'var(--color-text-muted)'
}

// Compute totals
function totalGoals(): number {
  return records.value.reduce((sum, r) => sum + r.goals, 0)
}
function totalAssists(): number {
  return records.value.reduce((sum, r) => sum + r.assists, 0)
}
</script>

<template>
  <wd-popup
    :model-value="show"
    position="bottom"
    closable
    safe-area-inset-bottom
    custom-class="stats-detail-popup"
    @update:model-value="emit('update:show', $event)"
  >
    <scroll-view scroll-y class="popup-scroll">
      <view class="popup-content">
        <!-- Header -->
        <view class="popup-header">
          <text class="popup-title">📊 数据详情</text>
          <text class="popup-subtitle">{{ nickname }} 的进球与助攻记录</text>
        </view>

        <!-- Summary Cards -->
        <view v-if="!loading && records.length > 0" class="summary-row">
          <view class="summary-card goals-card">
            <text class="summary-icon">⚽</text>
            <text class="summary-value">{{ totalGoals() }}</text>
            <text class="summary-label">总进球</text>
          </view>
          <view class="summary-card assists-card">
            <text class="summary-icon">🎯</text>
            <text class="summary-value">{{ totalAssists() }}</text>
            <text class="summary-label">总助攻</text>
          </view>
          <view class="summary-card matches-card">
            <text class="summary-icon">🏟️</text>
            <text class="summary-value">{{ records.length }}</text>
            <text class="summary-label">有数据场次</text>
          </view>
        </view>

        <!-- Loading -->
        <view v-if="loading" class="loading-state">
          <wd-loading size="24px" color="var(--color-primary)" />
        </view>

        <!-- Empty -->
        <view v-else-if="records.length === 0" class="empty-state">
          <text class="empty-icon">📭</text>
          <text class="empty-text">暂无进球或助攻记录</text>
        </view>

        <!-- Records List -->
        <view v-else class="records-list">
          <view v-for="record in records" :key="record.match_id" class="record-item">
            <view class="record-left">
              <text class="record-date">{{ formatDate(record.match_date) }}</text>
              <text class="record-title">{{ record.title }}</text>
              <text
                class="record-type-tag"
                :style="{ color: getTypeColor(record.type), borderColor: getTypeColor(record.type) }"
              >
                {{ getTypeLabel(record.type) }}
              </text>
            </view>
            <view class="record-right">
              <view v-if="record.goals > 0" class="record-stat goals">
                <text class="stat-emoji">⚽</text>
                <text class="stat-num">{{ record.goals }}</text>
              </view>
              <view v-if="record.assists > 0" class="record-stat assists">
                <text class="stat-emoji">🎯</text>
                <text class="stat-num">{{ record.assists }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>
    </scroll-view>
  </wd-popup>
</template>

<style scoped>
.popup-content {
  padding: 40rpx 32rpx 64rpx;
  min-height: 600rpx;
}

.popup-header {
  text-align: center;
  margin-bottom: 40rpx;
  display: flex;
  flex-direction: column;
}

.popup-title {
  font-size: 36rpx;
  font-weight: 700;
  color: var(--color-text);
}

.popup-subtitle {
  font-size: 26rpx;
  color: var(--color-text-secondary);
  margin-top: 8rpx;
}

/* Summary Cards */
.summary-row {
  display: flex;
  gap: 20rpx;
  margin-bottom: 40rpx;
}

.summary-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
  padding: 24rpx 16rpx;
  border-radius: var(--radius-md);
  background: var(--color-bg-elevated);
  border: 2rpx solid var(--color-border);
}

.summary-icon {
  font-size: 40rpx;
}

.summary-value {
  font-size: 44rpx;
  font-weight: 800;
  color: var(--color-text);
  line-height: 1.2;
}

.summary-label {
  font-size: 22rpx;
  color: var(--color-text-muted);
}

.goals-card {
  border-color: var(--color-primary-soft);
  background: var(--color-primary-soft);
}

.assists-card {
  border-color: var(--color-accent-soft);
  background: var(--color-accent-soft);
}

.matches-card {
  border-color: var(--color-info-soft);
  background: var(--color-info-soft);
}

/* Loading & Empty */
.loading-state,
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 96rpx 0;
}

.empty-icon {
  font-size: 96rpx;
  margin-bottom: 24rpx;
}

.empty-text {
  font-size: 28rpx;
  color: var(--color-text-muted);
}

/* Records List */
.records-list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.record-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 28rpx 32rpx;
  border-radius: var(--radius-md);
  background: var(--color-bg-elevated);
  border: 2rpx solid var(--color-border);
}

.record-left {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
  flex: 1;
  min-width: 0;
}

.record-date {
  font-size: 22rpx;
  color: var(--color-text-muted);
  font-weight: 500;
}

.record-title {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.record-type-tag {
  align-self: flex-start;
  margin-top: 4rpx;
  font-size: 22rpx;
  padding: 2rpx 20rpx;
  border-radius: 40rpx;
  border: 2rpx solid;
}

.record-right {
  display: flex;
  gap: 24rpx;
  flex-shrink: 0;
  margin-left: 24rpx;
}

.record-stat {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.stat-emoji {
  font-size: 32rpx;
}

.stat-num {
  font-size: 36rpx;
  font-weight: 800;
  line-height: 1;
}

.goals .stat-num {
  color: var(--color-primary);
}

.assists .stat-num {
  color: var(--color-accent);
}
</style>

<style lang="scss">
.stats-detail-popup {
  background: var(--color-bg-card);
  border-top-left-radius: var(--radius-xl);
  border-top-right-radius: var(--radius-xl);
}

.popup-scroll {
  max-height: 85vh;
}
</style>
