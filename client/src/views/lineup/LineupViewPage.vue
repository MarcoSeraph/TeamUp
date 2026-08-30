<template>
  <div class="lineup-view-page">
    <van-nav-bar
      title="阵容查看"
      left-text="返回"
      left-arrow
      @click-left="goBack"
    >
      <template #right>
        <van-button
          v-if="lineup?.status === 'published'"
          size="small"
          type="default"
          @click="goHistory"
        >
          历史版本
        </van-button>
      </template>
    </van-nav-bar>

    <van-loading v-if="loading" class="page-loading" size="32" />

    <template v-else-if="lineup">
      <!-- Set tabs (only when multiple sets exist) -->
      <div v-if="hasMultipleSets" class="set-tabs">
        <button
          v-for="n in 3"
          :key="n"
          class="set-tab"
          :class="{
            'set-tab--active': activeSet === n,
            'set-tab--filled': filledSets.includes(n),
          }"
          :disabled="!filledSets.includes(n)"
          @click="activeSet = n"
        >
          {{ setLabels[n - 1] }}
        </button>
      </div>

      <!-- Lineup info bar -->
      <div class="lineup-info-bar">
        <van-tag type="success" size="medium">{{ lineup.formation }}</van-tag>
        <span class="info-bar__size">{{ lineup.team_size }}人制</span>
        <span v-if="lineup.published_at" class="info-bar__time">
          发布于 {{ formatDate(lineup.published_at) }}
        </span>
      </div>

      <!-- Pitch -->
      <div class="pitch-area">
        <FootballPitch :interactive="false">
          <template #players>
            <PlayerCircle
              v-for="player in players"
              :key="player.user_id"
              :user-id="player.user_id"
              :jersey-number="player.jersey_number"
              :position-label="player.position_label"
              :username="player.username"
              :nickname="player.nickname"
              :pos-x="player.pos_x"
              :pos-y="player.pos_y"
              :show-name="true"
            />
          </template>
        </FootballPitch>
      </div>

      <!-- Player list -->
      <div class="player-list-section">
        <div class="section-header">
          <h3 class="section-title">球员列表</h3>
        </div>
        <div class="player-grid">
          <div
            v-for="player in players"
            :key="player.user_id"
            class="player-card glass-card"
          >
            <span class="player-card__number">
              {{ player.jersey_number ?? '-' }}
            </span>
            <span class="player-card__name">{{ player.username || player.nickname }}</span>
            <span class="player-card__label">{{ player.position_label || '-' }}</span>
          </div>
        </div>
      </div>

      <!-- Notes -->
      <div v-if="lineup.notes" class="notes-section">
        <h4 class="notes-title">📝 战术备注</h4>
        <p class="notes-content">{{ lineup.notes }}</p>
      </div>
    </template>

    <div v-else class="empty-state">
      <span style="font-size: 48px;">📋</span>
      <p>暂无阵容</p>
      <p class="empty-desc">场上队长尚未发布本场比赛的阵容</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import FootballPitch from '@/components/tactical/FootballPitch.vue'
import PlayerCircle from '@/components/tactical/PlayerCircle.vue'
import { useLineupView } from './hooks/useLineupView'

const route = useRoute()
const router = useRouter()
const matchId = Number(route.params.id)

const { loading, allLineups, activeSet, lineup, players, filledSets, load, loadById } = useLineupView(matchId)

const setLabels = ['阵容一', '阵容二', '阵容三']
const hasMultipleSets = computed(() => filledSets.value.length > 1)

function formatDate(dateStr: string): string {
  if (!dateStr) return ''
  const d = new Date(dateStr.replace(' ', 'T'))
  const month = d.getMonth() + 1
  const day = d.getDate()
  const hours = d.getHours().toString().padStart(2, '0')
  const mins = d.getMinutes().toString().padStart(2, '0')
  return `${month}/${day} ${hours}:${mins}`
}

function goBack() {
  router.back()
}

function goHistory() {
  router.push(`/match/${matchId}/lineup/history`)
}

onMounted(() => {
  const lineupId = route.query.id
  if (lineupId) {
    loadById(Number(lineupId))
  } else {
    load()
  }
})
</script>

<style scoped>
.lineup-view-page {
  min-height: 100vh;
  background: var(--color-bg, #1A1A2E);
  padding-bottom: 40px;
}

.page-loading {
  display: flex;
  justify-content: center;
  padding-top: 120px;
}

/* Set tabs */
.set-tabs {
  display: flex;
  gap: 6px;
  padding: 8px 16px;
}

.set-tab {
  flex: 1;
  padding: 8px 0;
  border-radius: 10px;
  border: 1.5px solid var(--color-border, rgba(255,255,255,0.08));
  background: transparent;
  color: var(--color-text-muted, #64748B);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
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

.set-tab:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.lineup-info-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px;
}

.info-bar__size {
  font-size: 13px;
  color: var(--color-text-secondary, #94A3B8);
}

.info-bar__time {
  font-size: 12px;
  color: var(--color-text-muted, #64748B);
  margin-left: auto;
}

.pitch-area {
  padding: 8px 12px;
}

.player-list-section {
  padding: 16px;

  .section-header {
    margin-bottom: 12px;
  }

  .section-title {
    font-size: 16px;
    font-weight: 700;
    color: var(--color-text, #E2E8F0);
  }
}

.player-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.player-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 12px 8px;
  text-align: center;
}

.player-card__number {
  font-size: 20px;
  font-weight: 800;
  color: var(--color-accent, #F59E0B);
}

.player-card__name {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text, #E2E8F0);
}

.player-card__label {
  font-size: 11px;
  color: var(--color-text-muted, #64748B);
  text-transform: uppercase;
}

.notes-section {
  padding: 16px;
}

.notes-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text, #E2E8F0);
  margin: 0 0 8px;
}

.notes-content {
  font-size: 14px;
  color: var(--color-text-secondary, #94A3B8);
  line-height: 1.6;
  background: rgba(255, 255, 255, 0.05);
  padding: 12px;
  border-radius: var(--radius-md, 12px);
}

.empty-state {
  text-align: center;
  padding: 80px 32px;
  color: var(--color-text-muted, #64748B);

  p {
    margin: 8px 0 0;
    font-size: 15px;
  }

  .empty-desc {
    font-size: 13px;
  }
}
</style>
