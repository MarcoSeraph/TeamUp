<script setup lang="ts">
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useLineupHistory } from '@/views/lineup/hooks/useLineupHistory'
import { navTo } from '@/utils/nav'

const matchIdRef = ref(0)
const { loading, history, load } = useLineupHistory(matchIdRef)

function formatDate(dateStr: string | null): string {
  if (!dateStr) return ''
  const d = new Date(dateStr.replace(' ', 'T'))
  const month = d.getMonth() + 1
  const day = d.getDate()
  const hours = d.getHours().toString().padStart(2, '0')
  const mins = d.getMinutes().toString().padStart(2, '0')
  return `${month}/${day} ${hours}:${mins}`
}

function viewLineup(lineupId: number) {
  navTo(`/pagesTactical/lineup/view?id=${matchIdRef.value}&lid=${lineupId}`)
}

onLoad((options) => {
  matchIdRef.value = Number(options?.id || 0)
  load()
})
</script>

<template>
  <view class="lineup-history-page">
    <wd-loading v-if="loading" custom-class="page-loading" />

    <template v-else>
      <view v-if="history.length === 0" class="empty-state">
        <text class="empty-icon">📋</text>
        <text class="empty-text">暂无历史版本</text>
      </view>

      <view v-else class="history-list">
        <view
          v-for="(item, idx) in history"
          :key="item.id"
          class="history-card glass-card"
          @click="viewLineup(item.id)"
        >
          <view class="history-card__main">
            <view class="history-card__header">
              <text class="history-version">v{{ history.length - idx }}</text>
              <text class="tag tag-primary">阵容{{ item.set_number }}</text>
              <text class="tag tag-success">{{ item.formation }}</text>
              <text class="history-size">{{ item.team_size }}人制</text>
            </view>
            <view class="history-card__meta">
              <text>由 {{ item.creator_nickname }} 发布</text>
              <text>{{ formatDate(item.published_at) }}</text>
            </view>
          </view>
          <wd-icon name="arrow-right" size="16px" color="var(--color-text-muted)" />
        </view>
      </view>
    </template>
  </view>
</template>

<style scoped>
.lineup-history-page {
  min-height: 100vh;
  background: var(--color-bg, #1A1A2E);
}

.empty-state {
  text-align: center;
  padding: 160rpx 64rpx;
  color: var(--color-text-muted, #64748B);
  display: flex;
  flex-direction: column;
  align-items: center;
}

.empty-icon {
  font-size: 96rpx;
}

.empty-text {
  margin-top: 16rpx;
  font-size: 30rpx;
}

.history-list {
  padding: 32rpx;
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.history-card {
  display: flex;
  align-items: center;
  padding: 28rpx 32rpx;
  gap: 24rpx;
}

.history-card__main {
  flex: 1;
}

.history-card__header {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 8rpx;
}

.history-version {
  font-size: 28rpx;
  font-weight: 700;
  color: var(--color-accent, #F59E0B);
}

.tag {
  font-size: 22rpx;
  font-weight: 600;
  padding: 4rpx 16rpx;
  border-radius: 12rpx;
}

.tag-primary {
  background: rgba(16, 185, 129, 0.12);
  color: var(--color-primary);
}

.tag-success {
  background: rgba(59, 130, 246, 0.12);
  color: #3B82F6;
}

.history-size {
  font-size: 24rpx;
  color: var(--color-text-secondary, #94A3B8);
}

.history-card__meta {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  font-size: 22rpx;
  color: var(--color-text-muted, #64748B);
}
</style>

<style lang="scss">
.page-loading {
  display: flex;
  justify-content: center;
  padding-top: 240rpx;
}
</style>
