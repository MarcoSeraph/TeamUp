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
    cup: '#E879F9',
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
  <van-popup
    :show="show"
    position="bottom"
    round
    closeable
    :style="{ maxHeight: '85vh' }"
    class="stats-detail-popup"
    @update:show="emit('update:show', $event)"
  >
    <div class="popup-content">
      <!-- Header -->
      <div class="popup-header">
        <div class="popup-title-row">
          <h3 class="popup-title">📊 数据详情</h3>
        </div>
        <p class="popup-subtitle">{{ nickname }} 的进球与助攻记录</p>
      </div>

      <!-- Summary Cards -->
      <div v-if="!loading && records.length > 0" class="summary-row">
        <div class="summary-card goals-card">
          <span class="summary-icon">⚽</span>
          <span class="summary-value">{{ totalGoals() }}</span>
          <span class="summary-label">总进球</span>
        </div>
        <div class="summary-card assists-card">
          <span class="summary-icon">🎯</span>
          <span class="summary-value">{{ totalAssists() }}</span>
          <span class="summary-label">总助攻</span>
        </div>
        <div class="summary-card matches-card">
          <span class="summary-icon">🏟️</span>
          <span class="summary-value">{{ records.length }}</span>
          <span class="summary-label">有数据场次</span>
        </div>
      </div>

      <!-- Loading -->
      <div v-if="loading" class="loading-state">
        <van-loading size="24px" color="var(--color-primary)">加载中...</van-loading>
      </div>

      <!-- Empty -->
      <div v-else-if="records.length === 0" class="empty-state">
        <div class="empty-icon">📭</div>
        <p class="empty-text">暂无进球或助攻记录</p>
      </div>

      <!-- Records List -->
      <div v-else class="records-list">
        <div
          v-for="record in records"
          :key="record.match_id"
          class="record-item"
        >
          <div class="record-left">
            <div class="record-date">{{ formatDate(record.match_date) }}</div>
            <div class="record-title">{{ record.title }}</div>
            <van-tag
              plain
              round
              :color="getTypeColor(record.type)"
              :text-color="getTypeColor(record.type)"
              class="record-type-tag"
            >
              {{ getTypeLabel(record.type) }}
            </van-tag>
          </div>
          <div class="record-right">
            <div v-if="record.goals > 0" class="record-stat goals">
              <span class="stat-emoji">⚽</span>
              <span class="stat-num">{{ record.goals }}</span>
            </div>
            <div v-if="record.assists > 0" class="record-stat assists">
              <span class="stat-emoji">🎯</span>
              <span class="stat-num">{{ record.assists }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </van-popup>
</template>

<style scoped>
.stats-detail-popup {
  background: var(--color-bg) !important;
}

.popup-content {
  padding: 20px 16px 32px;
  min-height: 300px;
}

.popup-header {
  text-align: center;
  margin-bottom: 20px;
}

.popup-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text);
  margin: 0;
}

.popup-subtitle {
  font-size: 13px;
  color: var(--color-text-secondary);
  margin-top: 4px;
}

/* Summary Cards */
.summary-row {
  display: flex;
  gap: 10px;
  margin-bottom: 20px;
}

.summary-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 12px 8px;
  border-radius: var(--radius-md);
  background: var(--glass-bg);
  border: 1px solid var(--glass-border);
}

.summary-icon {
  font-size: 20px;
}

.summary-value {
  font-size: 22px;
  font-weight: 800;
  color: var(--color-text);
  line-height: 1.2;
}

.summary-label {
  font-size: 11px;
  color: var(--color-text-muted);
}

.goals-card {
  border-color: rgba(16, 185, 129, 0.2);
  background: rgba(16, 185, 129, 0.08);
}

.assists-card {
  border-color: rgba(245, 158, 11, 0.2);
  background: rgba(245, 158, 11, 0.08);
}

.matches-card {
  border-color: rgba(99, 102, 241, 0.2);
  background: rgba(99, 102, 241, 0.08);
}

/* Loading & Empty */
.loading-state,
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 0;
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 12px;
}

.empty-text {
  font-size: 14px;
  color: var(--color-text-muted);
}

/* Records List */
.records-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.record-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-radius: var(--radius-md);
  background: var(--glass-bg);
  border: 1px solid var(--glass-border);
  transition: transform 0.15s ease;
}

.record-item:active {
  transform: scale(0.98);
}

.record-left {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 0;
}

.record-date {
  font-size: 11px;
  color: var(--color-text-muted);
  font-weight: 500;
}

.record-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.record-type-tag {
  align-self: flex-start;
  margin-top: 2px;
}

.record-right {
  display: flex;
  gap: 12px;
  flex-shrink: 0;
  margin-left: 12px;
}

.record-stat {
  display: flex;
  align-items: center;
  gap: 4px;
}

.stat-emoji {
  font-size: 16px;
}

.stat-num {
  font-size: 18px;
  font-weight: 800;
  line-height: 1;
}

.goals .stat-num {
  color: var(--color-primary-light);
}

.assists .stat-num {
  color: var(--color-accent-light);
}
</style>
