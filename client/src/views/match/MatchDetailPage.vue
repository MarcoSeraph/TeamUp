<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useMatchDetail } from './hooks/useMatchDetail'

const route = useRoute()
const router = useRouter()

const matchId = computed(() => Number(route.params.id))

const {
  loading,
  match,
  confirmed,
  waiting,
  mySignup,
  matchStats,
  submitting,
  isSignedUp,
  isCreator,
  canSignup,
  canClose,
  canRecord,
  canManageLineup,
  hasLineup,
  lineupStatus,
  lineupSetCount,
  progressPercent,
  loadDetail,
  handleSignup,
  handleCancel,
  handleCloseMatch,
} = useMatchDetail(matchId.value)

const showGuestsDialog = ref(false)
const guestsCount = ref(0)

// Count visible action buttons for flex layout
const actionButtonCount = computed(() => {
  let count = 0
  if (canManageLineup.value && (match.value.status === 'open' || match.value.status === 'full')) count++
  if (hasLineup.value && lineupStatus.value === 'published') count++
  if (canClose.value) count++
  if (canSignup.value) count++
  if ((match.value.status === 'closed' || match.value.status === 'completed') && canRecord.value) count++
  return count
})

function openSignupDialog() {
  // Non-friendly matches (league/cup): signup directly, no guest option
  if (match.value.type !== 'friendly') {
    handleSignup(0)
    return
  }
  guestsCount.value = 0
  showGuestsDialog.value = true
}

async function confirmSignup() {
  await handleSignup(guestsCount.value)
}

function formatMatchTime(matchDateStr: string, endTimeStr?: string): string {
  if (!matchDateStr) return ''
  const safeDateStr = matchDateStr.replace(' ', 'T')
  const d = new Date(safeDateStr)
  const year = d.getFullYear()
  const month = d.getMonth() + 1
  const day = d.getDate()
  const hours = d.getHours().toString().padStart(2, '0')
  const mins = d.getMinutes().toString().padStart(2, '0')
  const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  
  let result = `${year}年${month}月${day}日 ${weekDays[d.getDay()]} ${hours}:${mins}`
  
  if (endTimeStr) {
    const safeEndStr = endTimeStr.replace(' ', 'T')
    const end = new Date(safeEndStr)
    const endHours = end.getHours().toString().padStart(2, '0')
    const endMins = end.getMinutes().toString().padStart(2, '0')
    result += ` - ${endHours}:${endMins}`
  }
  
  return result
}

function formatSignupTime(dateStr: string): string {
  if (!dateStr) return ''
  const safeDateStr = dateStr.replace(' ', 'T')
  const d = new Date(safeDateStr)
  const month = d.getMonth() + 1
  const day = d.getDate()
  const hours = d.getHours().toString().padStart(2, '0')
  const mins = d.getMinutes().toString().padStart(2, '0')
  return `${month}/${day} ${hours}:${mins}`
}

function getPositionLabel(pos: string): string {
  const map: Record<string, string> = {
    ST: '前锋',
    LW: '左边锋',
    RW: '右边锋',
    CAM: '前腰',
    CM: '中前卫',
    CDM: '后腰',
    CB: '中后卫',
    LB: '左后卫',
    RB: '右后卫',
    GK: '守门员',
  }
  return map[pos] || pos || '未设置'
}

function getPositionColor(pos: string): string {
  const map: Record<string, string> = {
    ST: '#EF4444',
    LW: '#EF4444',
    RW: '#EF4444',
    CAM: '#10B981',
    CM: '#10B981',
    CDM: '#10B981',
    CB: '#3B82F6',
    LB: '#3B82F6',
    RB: '#3B82F6',
    GK: '#F59E0B',
  }
  return map[pos] || '#94A3B8'
}

function getStatusText(status: string): string {
  const map: Record<string, string> = {
    open: '报名中',
    full: '已满员（可候补）',
    closed: '已结束',
    completed: '已结束',
    cancelled: '已取消',
  }
  return map[status] || status
}

function getStatusColor(status: string): string {
  const map: Record<string, string> = {
    open: 'var(--color-success)',
    full: 'var(--color-warning)',
    closed: 'var(--color-text-muted)',
    completed: 'var(--color-text-muted)',
    cancelled: 'var(--color-danger)',
  }
  return map[status] || 'var(--color-text-muted)'
}

function goBack() {
  router.back()
}

onMounted(() => {
  loadDetail()
})
</script>

<template>
  <div class="detail-page">
    <!-- NavBar -->
    <van-nav-bar
      title="比赛详情"
      left-arrow
      :border="false"
      class="custom-navbar"
      @click-left="goBack"
    />

    <div v-if="loading" class="loading-wrapper">
      <van-loading size="36" color="var(--color-primary)" vertical>
        加载中...
      </van-loading>
    </div>

    <div v-else class="detail-content">
      <!-- Hero Section -->
      <div class="hero-section glass-card">
        <div class="hero-status">
          <span
            class="status-badge"
            :style="{ color: getStatusColor(match.status), borderColor: getStatusColor(match.status) }"
          >
            {{ getStatusText(match.status) }}
          </span>
          <span v-if="isCreator" class="creator-badge">我发起的</span>

          <!-- Stats recording status tags -->
          <span v-if="(match.status === 'closed' || match.status === 'completed') && matchStats.length > 0" class="stats-status-badge recorded">
            📊 数据已录入
          </span>
          <span v-if="(match.status === 'closed' || match.status === 'completed') && matchStats.length === 0" class="stats-status-badge pending">
            ⚠️ 待录入数据
          </span>
        </div>

        <h1 class="hero-title">{{ match.title }}</h1>

        <div class="hero-info-grid">
          <div class="hero-info-item full-width-item">
            <div class="info-icon-wrap">
              <van-icon name="clock-o" size="18" color="var(--color-primary)" />
            </div>
            <div class="info-detail">
              <span class="info-label">比赛时间</span>
              <span class="info-value">{{ formatMatchTime(match.match_date, match.end_time) }}</span>
            </div>
          </div>

          <div class="hero-info-item">
            <div class="info-icon-wrap">
              <van-icon name="location-o" size="18" color="var(--color-accent)" />
            </div>
            <div class="info-detail">
              <span class="info-label">比赛地点</span>
              <span class="info-value">{{ match.location }}</span>
            </div>
          </div>

          <div class="hero-info-item">
            <div class="info-icon-wrap">
              <van-icon name="gold-coin-o" size="18" color="#FBBF24" />
            </div>
            <div class="info-detail">
              <span class="info-label">费用</span>
              <span class="info-value">
                {{ match.cost_per_person > 0 ? `¥${match.cost_per_person}/人` : '免费' }}
              </span>
            </div>
          </div>

          <div class="hero-info-item">
            <div class="info-icon-wrap">
              <van-icon name="friends-o" size="18" color="#818CF8" />
            </div>
            <div class="info-detail">
              <span class="info-label">发起人</span>
              <span class="info-value">{{ match.creator_nickname }}</span>
            </div>
          </div>
        </div>

        <!-- Progress -->
        <div class="signup-progress">
          <div class="progress-header">
            <span class="progress-title">报名进度</span>
          </div>
          <div class="progress-section">
            <div class="progress-bar-lg">
              <div
                class="progress-fill-lg"
                :style="{
                  width: `${progressPercent}%`,
                  background: progressPercent >= 100 ? 'var(--gradient-accent)' : 'var(--gradient-primary)',
                }"
              ></div>
            </div>
            <span class="progress-text">
              {{ match.confirmed_count + (match.guests_count || 0) }} / {{ match.max_players }} 人已报名
              <span v-if="match.guests_count" class="guest-text">(会员{{ match.confirmed_count }}人)</span>
            </span>
          </div>
          <div v-if="match.waiting_count > 0" class="waiting-hint">
            <van-icon name="info-o" size="14" color="var(--color-accent)" />
            <span>{{ match.waiting_count }} 人在候补中</span>
          </div>
        </div>

        <!-- Description -->
        <div v-if="match.description" class="match-description">
          <h4 class="desc-title">比赛说明</h4>
          <p class="desc-content">{{ match.description }}</p>
        </div>
      </div>

      <!-- Match Stats Section (Only when closed and stats are recorded) -->
      <div v-if="match.status === 'closed' && matchStats.length > 0" class="player-section">
        <div class="section-header">
          <h3 class="section-title">📊 进球/助攻统计</h3>
        </div>
        <div class="player-list">
          <div
            v-for="stat in matchStats"
            :key="stat.user_id"
            class="player-item glass-card"
          >
            <div class="player-avatar">
              {{ (stat.nickname || 'U').charAt(0) }}
            </div>
            <div class="player-info">
              <span class="player-name">{{ stat.nickname }}</span>
              <span
                class="position-tag"
                :style="{ background: getPositionColor(stat.position) + '20', color: getPositionColor(stat.position) }"
              >
                {{ getPositionLabel(stat.position) }}
              </span>
            </div>
            <div class="stat-values">
              <span v-if="stat.goals > 0" class="stat-badge-value goal-badge">
                ⚽ {{ stat.goals }} 进球
              </span>
              <span v-if="stat.assists > 0" class="stat-badge-value assist-badge">
                👟 {{ stat.assists }} 助攻
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Empty stats hint when match is closed but no stats entered yet -->
      <div v-if="match.status === 'closed' && matchStats.length === 0" class="empty-players stats-empty">
        <span>此场比赛尚未录入球员进球/助攻统计数据。</span>
      </div>

      <!-- Confirmed List -->
      <div class="player-section">
        <div class="section-header">
          <h3 class="section-title">
            ✅ 已报名
            <span class="section-count">{{ confirmed.length }}</span>
          </h3>
        </div>
        <div v-if="confirmed.length === 0" class="empty-players">
          <span>暂无人报名，快来第一个报名吧！</span>
        </div>
        <div v-else class="player-list">
          <div
            v-for="(player, idx) in confirmed"
            :key="player.id"
            class="player-item glass-card"
          >
            <div class="player-rank">{{ idx + 1 }}</div>
            <div class="player-avatar">
              {{ (player.nickname || 'U').charAt(0) }}
            </div>
            <div class="player-info">
              <div class="name-row">
                <span class="player-name">{{ player.nickname }}</span>
                <span v-if="player.guests_count" class="player-guests">+{{ player.guests_count }}名外挂</span>
              </div>
              <span class="player-time">{{ formatSignupTime(player.signed_up_at) }}</span>
            </div>
            <span
              class="position-tag"
              :style="{ background: getPositionColor(player.position) + '20', color: getPositionColor(player.position) }"
            >
              {{ getPositionLabel(player.position) }}
            </span>
          </div>
        </div>
      </div>

      <!-- Waiting List -->
      <div v-if="waiting.length > 0" class="player-section">
        <div class="section-header">
          <h3 class="section-title">
            ⏳ 候补名单
            <span class="section-count">{{ waiting.length }}</span>
          </h3>
        </div>
        <div class="player-list">
          <div
            v-for="(player, idx) in waiting"
            :key="player.id"
            class="player-item glass-card waiting"
          >
            <div class="player-rank waiting-rank">{{ idx + 1 }}</div>
            <div class="player-avatar waiting-avatar">
              {{ (player.nickname || 'U').charAt(0) }}
            </div>
            <div class="player-info">
              <div class="name-row">
                <span class="player-name">{{ player.nickname }}</span>
                <span v-if="player.guests_count" class="player-guests">+{{ player.guests_count }}名外挂</span>
              </div>
              <span class="player-time">{{ formatSignupTime(player.signed_up_at) }}</span>
            </div>
            <span
              class="position-tag"
              :style="{ background: getPositionColor(player.position) + '20', color: getPositionColor(player.position) }"
            >
              {{ getPositionLabel(player.position) }}
            </span>
          </div>
        </div>
      </div>

      <!-- Manual Close Button (moved from bottom-action) -->
      <div v-if="canClose" class="manual-close-section">
        <van-button
          class="manual-close-btn"
          type="danger"
          block
          round
          :loading="submitting"
          @click="handleCloseMatch"
        >
          结束比赛
        </van-button>
        <p class="manual-close-hint">未设定结束时间的比赛需要手动结束</p>
      </div>

      <!-- Bottom spacer -->
      <div style="height: 100px"></div>
    </div>

    <!-- Bottom Action -->
    <div v-if="!loading" class="bottom-action">
      <div class="action-inner" :class="{ 'flex-actions': actionButtonCount >= 2 }">
        <!-- Lineup: Tactical Board button (captain/admin, when match is open/full) -->
        <van-button
          v-if="canManageLineup && (match.status === 'open' || match.status === 'full')"
          class="gradient-btn action-btn"
          :class="{ 'half-width': actionButtonCount >= 2 }"
          @click="router.push(`/match/${matchId}/tactical-board`)"
        >
          {{ hasLineup ? `阵容管理${lineupSetCount > 0 ? ` (${lineupSetCount})` : ''}` : '战术板' }}
        </van-button>

        <!-- Lineup: View button (all users, when lineup exists) -->
        <van-button
          v-if="hasLineup && lineupStatus === 'published'"
          class="gradient-btn action-btn"
          :class="{ 'half-width': actionButtonCount >= 2 }"
          @click="router.push(`/match/${matchId}/lineup`)"
        >
          查看阵容
        </van-button>

        <!-- Signup/Cancel button (only when open/full) -->
        <van-button
          v-if="canSignup && !isSignedUp"
          class="gradient-btn action-btn"
          :class="{ 'half-width': actionButtonCount >= 2 }"
          :loading="submitting"
          @click="openSignupDialog"
        >
          ⚽ 我要报名
        </van-button>
        <van-button
          v-if="canSignup && isSignedUp"
          class="cancel-btn action-btn"
          :class="{ 'half-width': actionButtonCount >= 2 }"
          :loading="submitting"
          @click="handleCancel"
        >
          取消报名
        </van-button>

        <!-- Record/Modify stats button (only when closed/completed and user is admin/editor) -->
        <van-button
          v-if="((match.status === 'closed' || match.status === 'completed') && canRecord)"
          class="gradient-btn action-btn record-btn"
          :class="{ 'half-width': actionButtonCount >= 2 }"
          @click="router.push(`/match/${matchId}/stats`)"
        >
          📊 {{ matchStats.length > 0 ? '修改比赛数据' : '记录比赛数据' }}
        </van-button>
      </div>
    </div>

    <!-- Signup Dialog -->
    <van-dialog
      v-model:show="showGuestsDialog"
      title="确认报名"
      show-cancel-button
      @confirm="confirmSignup"
    >
      <div class="guests-dialog-content">
        <div class="guests-row">
          <span>携带非会员朋友：</span>
          <van-stepper v-model="guestsCount" min="0" max="5" integer />
        </div>
        <p class="guests-tip">注意：带来的朋友将不记录独立数据，费用和责任统一由您承担。</p>
      </div>
    </van-dialog>
  </div>
</template>

<style scoped>
.detail-page {
  min-height: 100vh;
  background: var(--color-bg);
}

.guests-dialog-content {
  padding: 24px;
}

.guests-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  font-size: 15px;
  color: var(--color-text);
}

.guests-tip {
  font-size: 13px;
  color: var(--color-warning);
  line-height: 1.5;
  margin: 0;
}

.player-guests {
  margin-left: 6px;
  font-size: 12px;
  color: var(--color-primary);
  background: rgba(16, 185, 129, 0.1);
  padding: 2px 6px;
  border-radius: 4px;
  font-weight: bold;
}

.guest-text {
  font-size: 12px;
  color: var(--color-text-secondary);
  margin-left: 4px;
}

.custom-navbar {
  background: var(--color-bg-card) !important;
}

:deep(.custom-navbar .van-nav-bar__title) {
  color: var(--color-text);
  font-weight: 600;
}

/* Loading */
.loading-wrapper {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 60vh;
}

/* Content */
.detail-content {
  padding: 16px 20px;
}

/* Hero */
.hero-section {
  padding: 20px;
  margin-bottom: 16px;
}

.hero-status {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.status-badge {
  font-size: 12px;
  font-weight: 600;
  padding: 3px 10px;
  border: 1px solid;
  border-radius: 20px;
}

.creator-badge {
  font-size: 12px;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 20px;
  background: rgba(99, 102, 241, 0.15);
  color: #818CF8;
}

.hero-title {
  font-size: 22px;
  font-weight: 800;
  color: var(--color-text);
  margin-bottom: 20px;
  line-height: 1.3;
}

.hero-info-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-bottom: 20px;
}

.hero-info-item {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}

.full-width-item {
  grid-column: 1 / -1;
}

.info-icon-wrap {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--color-bg-input);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.info-detail {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.info-label {
  font-size: 11px;
  color: var(--color-text-muted);
}

.info-value {
  font-size: 13px;
  color: var(--color-text);
  font-weight: 600;
  word-break: break-all;
}

/* Progress */
.signup-progress {
  padding-top: 16px;
  border-top: 1px solid var(--color-divider);
}

.progress-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.progress-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
}

.progress-nums {
  font-size: 14px;
  color: var(--color-text-secondary);
}

.nums-current {
  font-size: 20px;
  font-weight: 700;
  color: var(--color-primary);
}

.progress-bar-lg {
  height: 10px;
  background: var(--color-bg-input);
  border-radius: 5px;
  overflow: hidden;
}

.progress-fill-lg {
  height: 100%;
  border-radius: 5px;
  transition: width 0.8s ease;
}

.waiting-hint {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--color-accent);
}

/* Description */
.match-description {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--color-divider);
}

.desc-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
  margin-bottom: 8px;
}

.desc-content {
  font-size: 14px;
  color: var(--color-text-secondary);
  line-height: 1.6;
  white-space: pre-wrap;
}

/* Player Section */
.player-section {
  margin-bottom: 16px;
}

.section-header {
  margin-bottom: 12px;
}

.section-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text);
}

.section-count {
  font-size: 14px;
  color: var(--color-primary);
  font-weight: 600;
  margin-left: 4px;
}

.empty-players {
  padding: 24px;
  text-align: center;
  font-size: 14px;
  color: var(--color-text-muted);
  background: var(--glass-bg);
  border-radius: var(--radius-md);
  border: 1px dashed var(--color-border);
}

.player-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.player-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
}

.player-item.waiting {
  opacity: 0.7;
}

.player-rank {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--gradient-primary);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.player-rank.waiting-rank {
  background: var(--color-bg-input);
  color: var(--color-text-muted);
}

.player-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--color-bg-elevated);
  color: var(--color-primary);
  font-size: 16px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.player-avatar.waiting-avatar {
  color: var(--color-text-muted);
}

.player-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.name-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.player-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.player-time {
  font-size: 11px;
  color: var(--color-text-muted);
}

.position-tag {
  font-size: 11px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 6px;
  flex-shrink: 0;
}

/* Bottom Action */
.bottom-action {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 100;
  background: var(--color-bg-card);
  border-top: 1px solid var(--glass-border);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  padding: 12px 20px;
  padding-bottom: calc(12px + env(safe-area-inset-bottom));
}

.action-inner {
  max-width: 500px;
  margin: 0 auto;
}

.action-btn {
  height: 48px !important;
  font-size: 16px !important;
  font-weight: 600 !important;
  border-radius: var(--radius-md) !important;
}

.cancel-btn {
  background: var(--color-danger) !important;
  border: none !important;
  color: #fff !important;
  box-shadow: 0 4px 16px rgba(239, 68, 68, 0.3);
}

.flex-actions {
  display: flex;
  gap: 12px;
}

.close-btn {
  background: var(--color-bg-elevated) !important;
  border: 1.5px solid var(--color-border) !important;
  color: var(--color-text-secondary) !important;
}

.half-width {
  flex: 1;
  width: auto !important;
}

.stat-values {
  display: flex;
  gap: 8px;
}

.stat-badge-value {
  font-size: 11px;
  font-weight: 700;
  padding: 4px 8px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
}

.goal-badge {
  background: rgba(239, 68, 68, 0.1) !important;
  color: #EF4444 !important;
}

.assist-badge {
  background: rgba(16, 185, 129, 0.1) !important;
  color: var(--color-primary) !important;
}

.stats-empty {
  margin-bottom: 16px;
}

.stats-status-badge {
  font-size: 11px;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 20px;
  border: 1.5px solid;
  display: inline-flex;
  align-items: center;
  margin-left: 8px;
}

.stats-status-badge.recorded {
  background: rgba(16, 185, 129, 0.12) !important;
  color: var(--color-primary) !important;
  border-color: var(--color-primary) !important;
}

.stats-status-badge.pending {
  background: rgba(245, 158, 11, 0.12) !important;
  color: var(--color-accent) !important;
  border-color: var(--color-accent) !important;
}

.manual-close-section {
  margin: 24px 0 16px;
  padding: 0 16px;
}

.manual-close-hint {
  text-align: center;
  font-size: 12px;
  color: var(--color-text-muted);
  margin-top: 8px;
}
</style>
