<template>
  <div class="lineup-history-page">
    <van-nav-bar
      title="阵容历史"
      left-text="返回"
      left-arrow
      @click-left="goBack"
    />

    <van-loading v-if="loading" class="page-loading" size="32" />

    <template v-else>
      <div v-if="history.length === 0" class="empty-state">
        <span style="font-size: 48px;">📋</span>
        <p>暂无历史版本</p>
      </div>

      <div v-else class="history-list">
        <div
          v-for="(item, idx) in history"
          :key="item.id"
          class="history-card glass-card"
          @click="viewLineup(item.id)"
        >
          <div class="history-card__header">
            <span class="history-version">v{{ history.length - idx }}</span>
            <van-tag type="primary" size="small">阵容{{ item.set_number }}</van-tag>
            <van-tag type="success" size="small">{{ item.formation }}</van-tag>
            <span class="history-size">{{ item.team_size }}人制</span>
          </div>
          <div class="history-card__meta">
            <span>由 {{ item.creator_nickname }} 发布</span>
            <span>{{ formatDate(item.published_at) }}</span>
          </div>
          <van-icon name="arrow" color="var(--color-text-muted)" />
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useLineupHistory } from './hooks/useLineupHistory'

const route = useRoute()
const router = useRouter()
const matchId = Number(route.params.id)

const { loading, history, load } = useLineupHistory(matchId)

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
  router.push(`/match/${matchId}/lineup?id=${lineupId}`)
}

function goBack() {
  router.back()
}

onMounted(() => {
  load()
})
</script>

<style scoped>
.lineup-history-page {
  min-height: 100vh;
  background: var(--color-bg, #1A1A2E);
}

.page-loading {
  display: flex;
  justify-content: center;
  padding-top: 120px;
}

.empty-state {
  text-align: center;
  padding: 80px 32px;
  color: var(--color-text-muted, #64748B);

  p {
    margin: 8px 0 0;
    font-size: 15px;
  }
}

.history-list {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.history-card {
  display: flex;
  align-items: center;
  padding: 14px 16px;
  cursor: pointer;
  gap: 12px;

  &:active {
    transform: scale(0.98);
  }
}

.history-card__header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.history-version {
  font-size: 14px;
  font-weight: 700;
  color: var(--color-accent, #F59E0B);
}

.history-size {
  font-size: 12px;
  color: var(--color-text-secondary, #94A3B8);
}

.history-card__meta {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11px;
  color: var(--color-text-muted, #64748B);
}
</style>
