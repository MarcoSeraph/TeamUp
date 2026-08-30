<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import PitchBoard from '@/components/tactical/PitchBoard.vue'
import { useLineupView } from '@/views/lineup/hooks/useLineupView'
import { navTo } from '@/utils/nav'
import type { LineupPlayerInfo } from '@/types'

const matchIdRef = ref(0)
const { loading, allLineups, activeSet, lineup, players, filledSets, load, loadById } =
  useLineupView(matchIdRef)

const setLabels = ['阵容一', '阵容二', '阵容三']
const hasMultipleSets = computed(() => filledSets.value.length > 1)

// PitchBoard 消费的播放器数据形态（与 H5 PlayerCircle 一致）
const boardPlayers = computed<LineupPlayerInfo[]>(() => players.value)

function formatDate(dateStr: string): string {
  if (!dateStr) return ''
  const d = new Date(dateStr.replace(' ', 'T'))
  const month = d.getMonth() + 1
  const day = d.getDate()
  const hours = d.getHours().toString().padStart(2, '0')
  const mins = d.getMinutes().toString().padStart(2, '0')
  return `${month}/${day} ${hours}:${mins}`
}

function goHistory() {
  navTo(`/pages/lineup/history?id=${matchIdRef.value}`)
}

onLoad((options) => {
  matchIdRef.value = Number(options?.id || 0)
  const lineupId = options?.lid ? Number(options.lid) : null
  if (lineupId) {
    loadById(lineupId)
  } else {
    load()
  }
})
</script>

<template>
  <view class="lineup-view-page">
    <wd-loading v-if="loading" custom-class="page-loading" />

    <template v-else-if="lineup">
      <!-- Set tabs (only when multiple sets exist) -->
      <view v-if="hasMultipleSets" class="set-tabs">
        <view
          v-for="n in 3"
          :key="n"
          class="set-tab"
          :class="{
            'set-tab--active': activeSet === n,
            'set-tab--filled': filledSets.includes(n),
            'set-tab--disabled': !filledSets.includes(n),
          }"
          @click="filledSets.includes(n) && (activeSet = n)"
        >
          {{ setLabels[n - 1] }}
        </view>
      </view>

      <!-- Lineup info bar -->
      <view class="lineup-info-bar">
        <text class="formation-tag">{{ lineup.formation }}</text>
        <text class="info-bar__size">{{ lineup.team_size }}人制</text>
        <text v-if="lineup.published_at" class="info-bar__time">
          发布于 {{ formatDate(lineup.published_at) }}
        </text>
      </view>

      <!-- Pitch -->
      <view class="pitch-area">
        <PitchBoard :players="boardPlayers" :interactive="false" />
      </view>

      <!-- Player list -->
      <view class="player-list-section">
        <view class="section-header">
          <text class="section-title">球员列表</text>
        </view>
        <view class="player-grid">
          <view v-for="player in players" :key="player.user_id" class="player-card glass-card">
            <text class="player-card__number">{{ player.jersey_number ?? '-' }}</text>
            <text class="player-card__name">{{ player.username || player.nickname }}</text>
            <text class="player-card__label">{{ player.position_label || '-' }}</text>
          </view>
        </view>
      </view>

      <!-- Notes -->
      <view v-if="lineup.notes" class="notes-section">
        <text class="notes-title">📝 战术备注</text>
        <text class="notes-content">{{ lineup.notes }}</text>
      </view>
    </template>

    <view v-else class="empty-state">
      <text class="empty-icon">📋</text>
      <text class="empty-text">暂无阵容</text>
      <text class="empty-desc">场上队长尚未发布本场比赛的阵容</text>
    </view>
  </view>
</template>

<style scoped>
.lineup-view-page {
  min-height: 100vh;
  background: var(--color-bg, #1A1A2E);
  padding-bottom: 80rpx;
}

/* Set tabs */
.set-tabs {
  display: flex;
  gap: 12rpx;
  padding: 16rpx 32rpx;
}

.set-tab {
  flex: 1;
  padding: 16rpx 0;
  border-radius: 20rpx;
  border: 3rpx solid var(--color-border, rgba(255, 255, 255, 0.08));
  background: transparent;
  color: var(--color-text-muted, #64748B);
  font-size: 26rpx;
  font-weight: 600;
  text-align: center;
}

.set-tab--active {
  border-color: var(--color-primary, #10B981);
  background: rgba(16, 185, 129, 0.1);
  color: var(--color-primary, #10B981);
}

.set-tab--filled:not(.set-tab--active) {
  border-color: rgba(255, 255, 255, 0.15);
  color: var(--color-text-secondary, #94A3B8);
}

.set-tab--disabled {
  opacity: 0.3;
}

.lineup-info-bar {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 20rpx 32rpx;
}

.formation-tag {
  font-size: 24rpx;
  font-weight: 600;
  padding: 8rpx 24rpx;
  border-radius: 16rpx;
  background: rgba(16, 185, 129, 0.12);
  color: var(--color-success);
}

.info-bar__size {
  font-size: 26rpx;
  color: var(--color-text-secondary, #94A3B8);
}

.info-bar__time {
  font-size: 24rpx;
  color: var(--color-text-muted, #64748B);
  margin-left: auto;
}

.pitch-area {
  padding: 16rpx 24rpx;
}

.player-list-section {
  padding: 32rpx;
}

.section-header {
  margin-bottom: 24rpx;
}

.section-title {
  font-size: 32rpx;
  font-weight: 700;
  color: var(--color-text, #E2E8F0);
}

.player-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 20rpx;
}

.player-card {
  width: calc((100% - 40rpx) / 3);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
  padding: 24rpx 16rpx;
  text-align: center;
}

.player-card__number {
  font-size: 40rpx;
  font-weight: 800;
  color: var(--color-accent, #F59E0B);
}

.player-card__name {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--color-text, #E2E8F0);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.player-card__label {
  font-size: 22rpx;
  color: var(--color-text-muted, #64748B);
  text-transform: uppercase;
}

.notes-section {
  padding: 32rpx;
  display: flex;
  flex-direction: column;
}

.notes-title {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--color-text, #E2E8F0);
  margin-bottom: 16rpx;
}

.notes-content {
  font-size: 28rpx;
  color: var(--color-text-secondary, #94A3B8);
  line-height: 1.6;
  background: rgba(255, 255, 255, 0.05);
  padding: 24rpx;
  border-radius: var(--radius-md, 24rpx);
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

.empty-desc {
  margin-top: 8rpx;
  font-size: 26rpx;
}
</style>

<style lang="scss">
.page-loading {
  display: flex;
  justify-content: center;
  padding-top: 240rpx;
}
</style>
