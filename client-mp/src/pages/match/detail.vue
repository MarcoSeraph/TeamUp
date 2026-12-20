<script setup lang="ts">
import { computed, ref, onUnmounted } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { useMatchDetail } from '@/views/match/hooks/useMatchDetail'
import { navTo } from '@/utils/nav'
import { onLineupPublished } from '@/composables/useWS'

const matchIdRef = ref(0)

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
} = useMatchDetail(matchIdRef)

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
    ST: 'var(--color-danger)',
    LW: 'var(--color-danger)',
    RW: 'var(--color-danger)',
    CAM: 'var(--color-primary)',
    CM: 'var(--color-primary)',
    CDM: 'var(--color-primary)',
    CB: 'var(--color-info)',
    LB: 'var(--color-info)',
    RB: 'var(--color-info)',
    GK: 'var(--color-warning)',
  }
  return map[pos] || 'var(--color-text-muted)'
}

function getPositionBg(pos: string): string {
  const map: Record<string, string> = {
    ST: 'var(--color-danger-soft)',
    LW: 'var(--color-danger-soft)',
    RW: 'var(--color-danger-soft)',
    CAM: 'var(--color-primary-soft)',
    CM: 'var(--color-primary-soft)',
    CDM: 'var(--color-primary-soft)',
    CB: 'var(--color-info-soft)',
    LB: 'var(--color-info-soft)',
    RB: 'var(--color-info-soft)',
    GK: 'var(--color-warning-soft)',
  }
  return map[pos] || 'var(--color-bg-subtle)'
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
    full: 'var(--color-accent)',
    closed: 'var(--color-text-muted)',
    completed: 'var(--color-text-muted)',
    cancelled: 'var(--color-danger)',
  }
  return map[status] || 'var(--color-text-muted)'
}

function getStatusBg(status: string): string {
  const map: Record<string, string> = {
    open: 'var(--color-success-soft)',
    full: 'var(--color-accent-soft)',
    closed: 'var(--color-bg-subtle)',
    completed: 'var(--color-bg-subtle)',
    cancelled: 'var(--color-danger-soft)',
  }
  return map[status] || 'var(--color-bg-subtle)'
}

function goTacticalBoard() {
  navTo(`/pagesTactical/lineup/board?id=${matchIdRef.value}`)
}

function goLineupView() {
  navTo(`/pagesTactical/lineup/view?id=${matchIdRef.value}`)
}

function goRecordStats() {
  navTo(`/pagesAdmin/admin/match-stats?id=${matchIdRef.value}`)
}

onLoad((options) => {
  matchIdRef.value = Number(options?.id || 0)
  loadDetail()
  // 实时通知（Task 4.2）：本场比赛阵容发布 → 刷新详情
  offWsNotify = onLineupPublished((data) => {
    if (!data || data.match_id === matchIdRef.value) {
      loadDetail()
    }
  })
})

let offWsNotify: (() => void) | null = null
onUnmounted(() => {
  offWsNotify?.()
  offWsNotify = null
})
</script>

<template>
  <view class="detail-page">
    <view v-if="loading" class="loading-wrapper">
      <wd-loading size="36px" color="var(--color-primary)" vertical>
        加载中...
      </wd-loading>
    </view>

    <view v-else class="detail-content">
      <!-- Hero Section -->
      <view class="hero-section glass-card">
        <view class="hero-status">
          <text v-if="match.branch_name" class="branch-badge">📍 {{ match.branch_name }}</text>
          <text
            class="status-badge"
            :style="{
              color: getStatusColor(match.status),
              background: getStatusBg(match.status),
              borderColor: 'transparent',
            }"
          >
            {{ getStatusText(match.status) }}
          </text>
          <text v-if="isCreator" class="creator-badge">我发起的</text>

          <!-- Stats recording status tags -->
          <text
            v-if="(match.status === 'closed' || match.status === 'completed') && matchStats.length > 0"
            class="stats-status-badge recorded"
          >
            📊 数据已录入
          </text>
          <text
            v-if="(match.status === 'closed' || match.status === 'completed') && matchStats.length === 0"
            class="stats-status-badge pending"
          >
            ⚠️ 待录入数据
          </text>
        </view>

        <text class="hero-title">{{ match.title }}</text>

        <view class="hero-info-grid">
          <view class="hero-info-item full-width-item">
            <view class="info-icon-wrap">
              <wd-icon name="clock" size="18px" color="var(--color-primary)" />
            </view>
            <view class="info-detail">
              <text class="info-label">比赛时间</text>
              <text class="info-value">{{ formatMatchTime(match.match_date, match.end_time) }}</text>
            </view>
          </view>

          <view class="hero-info-item">
            <view class="info-icon-wrap">
              <wd-icon name="location" size="18px" color="var(--color-accent)" />
            </view>
            <view class="info-detail">
              <text class="info-label">比赛地点</text>
              <text class="info-value">{{ match.location }}</text>
            </view>
          </view>

          <view class="hero-info-item">
            <view class="info-icon-wrap">
              <wd-icon name="money-circle" size="18px" color="var(--color-accent)" />
            </view>
            <view class="info-detail">
              <text class="info-label">费用</text>
              <text class="info-value">
                {{ match.cost_per_person > 0 ? `¥${match.cost_per_person}/人` : '免费' }}
              </text>
            </view>
          </view>

          <view class="hero-info-item">
            <view class="info-icon-wrap">
              <wd-icon name="usergroup" size="18px" color="var(--color-info)" />
            </view>
            <view class="info-detail">
              <text class="info-label">发起人</text>
              <text class="info-value">{{ match.creator_nickname }}</text>
            </view>
          </view>
        </view>

        <!-- Progress -->
        <view class="signup-progress">
          <view class="progress-header">
            <text class="progress-title">报名进度</text>
          </view>
          <view class="progress-section">
            <view class="progress-bar-lg">
              <view
                class="progress-fill-lg"
                :style="{
                  width: `${progressPercent}%`,
                  background: progressPercent >= 100 ? 'var(--gradient-accent)' : 'var(--gradient-primary)',
                }"
              ></view>
            </view>
            <text class="progress-text">
              {{ match.confirmed_count + (match.guests_count || 0) }} / {{ match.max_players }} 人已报名
              <text v-if="match.guests_count" class="guest-text">(会员{{ match.confirmed_count }}人)</text>
            </text>
          </view>
          <view v-if="match.waiting_count > 0" class="waiting-hint">
            <wd-icon name="info-circle" size="14px" color="var(--color-accent)" />
            <text>{{ match.waiting_count }} 人在候补中</text>
          </view>
        </view>

        <!-- Description -->
        <view v-if="match.description" class="match-description">
          <text class="desc-title">比赛说明</text>
          <text class="desc-content">{{ match.description }}</text>
        </view>
      </view>

      <!-- Match Stats Section (Only when closed and stats are recorded) -->
      <view v-if="match.status === 'closed' && matchStats.length > 0" class="player-section">
        <view class="section-header">
          <text class="section-title">📊 进球/助攻统计</text>
        </view>
        <view class="player-list">
          <view
            v-for="stat in matchStats"
            :key="stat.user_id"
            class="player-item glass-card"
          >
            <view class="player-avatar">
              <text>{{ (stat.nickname || 'U').charAt(0) }}</text>
            </view>
            <view class="player-info">
              <text class="player-name">{{ stat.nickname }}</text>
              <text
                class="position-tag"
                :style="{ background: getPositionBg(stat.position), color: getPositionColor(stat.position) }"
              >
                {{ getPositionLabel(stat.position) }}
              </text>
            </view>
            <view class="stat-values">
              <text v-if="stat.goals > 0" class="stat-badge-value goal-badge">
                ⚽ {{ stat.goals }} 进球
              </text>
              <text v-if="stat.assists > 0" class="stat-badge-value assist-badge">
                👟 {{ stat.assists }} 助攻
              </text>
            </view>
          </view>
        </view>
      </view>

      <!-- Empty stats hint when match is closed but no stats entered yet -->
      <view v-if="match.status === 'closed' && matchStats.length === 0" class="empty-players stats-empty">
        <text>此场比赛尚未录入球员进球/助攻统计数据。</text>
      </view>

      <!-- Confirmed List -->
      <view class="player-section">
        <view class="section-header">
          <view class="section-title-row">
            <text class="section-title">✅ 已报名</text>
            <text class="section-count">{{ confirmed.length }}</text>
          </view>
        </view>
        <view v-if="confirmed.length === 0" class="empty-players">
          <text>暂无人报名，快来第一个报名吧！</text>
        </view>
        <view v-else class="player-list">
          <view
            v-for="(player, idx) in confirmed"
            :key="player.id"
            class="player-item glass-card"
          >
            <view class="player-rank"><text>{{ idx + 1 }}</text></view>
            <view class="player-avatar">
              <text>{{ (player.nickname || 'U').charAt(0) }}</text>
            </view>
            <view class="player-info">
              <view class="name-row">
                <text class="player-name">{{ player.nickname }}</text>
                <text v-if="player.guests_count" class="player-guests">+{{ player.guests_count }}名外挂</text>
              </view>
              <text class="player-time">{{ formatSignupTime(player.signed_up_at) }}</text>
            </view>
            <text
              class="position-tag"
              :style="{ background: getPositionBg(player.position), color: getPositionColor(player.position) }"
            >
              {{ getPositionLabel(player.position) }}
            </text>
          </view>
        </view>
      </view>

      <!-- Waiting List -->
      <view v-if="waiting.length > 0" class="player-section">
        <view class="section-header">
          <view class="section-title-row">
            <text class="section-title">⏳ 候补名单</text>
            <text class="section-count">{{ waiting.length }}</text>
          </view>
        </view>
        <view class="player-list">
          <view
            v-for="(player, idx) in waiting"
            :key="player.id"
            class="player-item glass-card waiting"
          >
            <view class="player-rank waiting-rank"><text>{{ idx + 1 }}</text></view>
            <view class="player-avatar waiting-avatar">
              <text>{{ (player.nickname || 'U').charAt(0) }}</text>
            </view>
            <view class="player-info">
              <view class="name-row">
                <text class="player-name">{{ player.nickname }}</text>
                <text v-if="player.guests_count" class="player-guests">+{{ player.guests_count }}名外挂</text>
              </view>
              <text class="player-time">{{ formatSignupTime(player.signed_up_at) }}</text>
            </view>
            <text
              class="position-tag"
              :style="{ background: getPositionBg(player.position), color: getPositionColor(player.position) }"
            >
              {{ getPositionLabel(player.position) }}
            </text>
          </view>
        </view>
      </view>

      <!-- Manual Close Button -->
      <view v-if="canClose" class="manual-close-section">
        <wd-button
          custom-class="manual-close-btn"
          block
          round
          :loading="submitting"
          custom-style="background: var(--color-danger-soft); border: 1px solid var(--color-danger); color: var(--color-danger);"
          @click="handleCloseMatch"
        >
          结束比赛
        </wd-button>
        <text class="manual-close-hint">未设定结束时间的比赛需要手动结束</text>
      </view>

      <!-- Bottom spacer -->
      <view class="bottom-spacer"></view>
    </view>

    <!-- Bottom Action -->
    <view v-if="!loading" class="bottom-action">
      <view class="action-inner" :class="{ 'flex-actions': actionButtonCount >= 2 }">
        <!-- Lineup: Tactical Board button (captain/admin, when match is open/full) -->
        <wd-button
          v-if="canManageLineup && (match.status === 'open' || match.status === 'full')"
          custom-class="action-btn gradient-btn"
          :custom-style="{ flex: actionButtonCount >= 2 ? '1' : 'auto' }"
          @click="goTacticalBoard"
        >
          {{ hasLineup ? `阵容管理${lineupSetCount > 0 ? ` (${lineupSetCount})` : ''}` : '战术板' }}
        </wd-button>

        <!-- Lineup: View button (all users, when lineup exists) -->
        <wd-button
          v-if="hasLineup && lineupStatus === 'published'"
          custom-class="action-btn gradient-btn"
          :custom-style="{ flex: actionButtonCount >= 2 ? '1' : 'auto' }"
          @click="goLineupView"
        >
          查看阵容
        </wd-button>

        <!-- Signup/Cancel button (only when open/full) -->
        <wd-button
          v-if="canSignup && !isSignedUp"
          custom-class="action-btn gradient-btn"
          :custom-style="{ flex: actionButtonCount >= 2 ? '1' : 'auto' }"
          :loading="submitting"
          @click="openSignupDialog"
        >
          ⚽ 我要报名
        </wd-button>
        <wd-button
          v-if="canSignup && isSignedUp"
          custom-class="action-btn"
          :custom-style="{
            flex: actionButtonCount >= 2 ? '1' : 'auto',
            background: 'var(--color-danger-soft)',
            border: '1px solid var(--color-danger)',
            color: 'var(--color-danger)',
          }"
          :loading="submitting"
          @click="handleCancel"
        >
          取消报名
        </wd-button>

        <!-- Record/Modify stats button -->
        <wd-button
          v-if="(match.status === 'closed' || match.status === 'completed') && canRecord"
          custom-class="action-btn gradient-btn"
          :custom-style="{ flex: actionButtonCount >= 2 ? '1' : 'auto' }"
          @click="goRecordStats"
        >
          📊 {{ matchStats.length > 0 ? '修改比赛数据' : '记录比赛数据' }}
        </wd-button>
      </view>
    </view>

    <!-- Signup Dialog -->
    <wd-popup v-model="showGuestsDialog" position="center" custom-class="guests-popup">
      <view class="guests-dialog-content">
        <text class="guests-title">确认报名</text>
        <view class="guests-row">
          <text>携带非会员朋友：</text>
          <wd-input-number v-model="guestsCount" :min="0" :max="5" />
        </view>
        <text class="guests-tip">注意：带来的朋友将不记录独立数据，费用和责任统一由您承担。</text>
        <view class="guests-actions">
          <wd-button plain custom-style="flex: 1;" @click="showGuestsDialog = false">取消</wd-button>
          <wd-button custom-style="flex: 1;" @click="confirmSignup">确认报名</wd-button>
        </view>
      </view>
    </wd-popup>
  </view>
</template>

<style scoped>
.detail-page {
  min-height: 100vh;
  background: var(--color-bg);
}

.bottom-spacer {
  height: 200rpx;
}

.guests-popup {
  width: 600rpx;
  border-radius: var(--radius-lg);
  background: var(--color-bg-card);
}

.guests-dialog-content {
  padding: 40rpx;
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.guests-title {
  font-size: 34rpx;
  font-weight: 700;
  color: var(--color-text);
  text-align: center;
}

.guests-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 28rpx;
  color: var(--color-text);
}

.guests-tip {
  font-size: 24rpx;
  color: var(--color-warning);
  line-height: 1.5;
}

.guests-actions {
  display: flex;
  gap: 20rpx;
  margin-top: 8rpx;
}

.player-guests {
  margin-left: 12rpx;
  font-size: 24rpx;
  color: var(--color-primary);
  background: var(--color-primary-soft);
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  font-weight: bold;
}

.guest-text {
  font-size: 24rpx;
  color: var(--color-text-secondary);
  margin-left: 8rpx;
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
  padding: 32rpx 40rpx;
}

/* Hero */
.hero-section {
  padding: 40rpx;
  margin-bottom: 32rpx;
}

.hero-status {
  display: flex;
  gap: 16rpx;
  margin-bottom: 24rpx;
  flex-wrap: wrap;
}

.status-badge {
  font-size: 24rpx;
  font-weight: 600;
  padding: 6rpx 20rpx;
  border: 2rpx solid;
  border-radius: 40rpx;
}

.branch-badge {
  font-size: 24rpx;
  font-weight: 600;
  padding: 6rpx 20rpx;
  border-radius: 40rpx;
  background: var(--color-primary-soft);
  color: var(--color-primary);
  border: 1rpx solid var(--color-primary-soft);
}

.creator-badge {
  font-size: 24rpx;
  font-weight: 600;
  padding: 6rpx 20rpx;
  border-radius: 40rpx;
  background: var(--color-info-soft);
  color: var(--color-info);
}

.hero-title {
  font-size: 44rpx;
  font-weight: 800;
  color: var(--color-text);
  margin-bottom: 40rpx;
  line-height: 1.3;
  display: block;
}

.hero-info-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 32rpx;
  margin-bottom: 40rpx;
}

.hero-info-item {
  display: flex;
  gap: 20rpx;
  align-items: flex-start;
  width: calc(50% - 16rpx);
  box-sizing: border-box;
}

.full-width-item {
  width: 100%;
}

.info-icon-wrap {
  width: 72rpx;
  height: 72rpx;
  border-radius: 20rpx;
  background: var(--color-bg-input);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.info-detail {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  min-width: 0;
}

.info-label {
  font-size: 22rpx;
  color: var(--color-text-muted);
  display: block;
}

.info-value {
  font-size: 26rpx;
  color: var(--color-text);
  font-weight: 600;
  word-break: break-all;
}

/* Progress */
.signup-progress {
  padding-top: 32rpx;
  border-top: 2rpx solid var(--color-divider);
}

.progress-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
}

.progress-title {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--color-text);
  display: block;
}

.progress-bar-lg {
  height: 20rpx;
  background: var(--color-bg-input);
  border-radius: 10rpx;
  overflow: hidden;
}

.progress-fill-lg {
  height: 100%;
  border-radius: 10rpx;
  transition: width 0.8s ease;
}

.waiting-hint {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-top: 16rpx;
  font-size: 24rpx;
  color: var(--color-accent);
}

/* Description */
.match-description {
  margin-top: 32rpx;
  padding-top: 32rpx;
  border-top: 2rpx solid var(--color-divider);
  display: flex;
  flex-direction: column;
}

.desc-title {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--color-text);
  margin-bottom: 16rpx;
  display: block;
}

.desc-content {
  font-size: 28rpx;
  color: var(--color-text-secondary);
  line-height: 1.6;
  white-space: pre-wrap;
}

/* Player Section */
.player-section {
  margin-bottom: 32rpx;
}

.section-header {
  margin-bottom: 24rpx;
}

.section-title-row {
  display: flex;
  align-items: center;
}

.section-title {
  font-size: 32rpx;
  font-weight: 700;
  color: var(--color-text);
}

.section-count {
  font-size: 28rpx;
  color: var(--color-primary);
  font-weight: 600;
  margin-left: 8rpx;
}

.empty-players {
  padding: 48rpx;
  text-align: center;
  font-size: 28rpx;
  color: var(--color-text-muted);
  background: var(--color-bg-card);
  border-radius: var(--radius-md);
  border: 2rpx dashed var(--color-border);
}

.player-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.player-item {
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 28rpx 32rpx;
}

.player-item.waiting {
  opacity: 0.7;
}

.player-rank {
  width: 48rpx;
  height: 48rpx;
  border-radius: 50%;
  background: var(--gradient-primary);
  color: var(--color-text-inverse);
  font-size: 24rpx;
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
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
  background: var(--color-bg-elevated);
  color: var(--color-primary);
  font-size: 32rpx;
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
  gap: 8rpx;
  min-width: 0;
}

.name-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.player-name {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.player-time {
  font-size: 22rpx;
  color: var(--color-text-muted);
}

.position-tag {
  font-size: 22rpx;
  font-weight: 600;
  padding: 6rpx 16rpx;
  border-radius: 12rpx;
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
  border-top: 1rpx solid var(--color-border);
  box-shadow: var(--shadow-card);
  padding: 24rpx 40rpx;
  padding-bottom: calc(24rpx + env(safe-area-inset-bottom));
}

.action-inner {
  max-width: 1000rpx;
  margin: 0 auto;
}

.flex-actions {
  display: flex;
  gap: 24rpx;
}

.stat-values {
  display: flex;
  gap: 16rpx;
}

.stat-badge-value {
  font-size: 22rpx;
  font-weight: 700;
  padding: 8rpx 16rpx;
  border-radius: 12rpx;
  display: inline-flex;
  align-items: center;
}

.goal-badge {
  background: var(--color-danger-soft);
  color: var(--color-danger);
}

.assist-badge {
  background: var(--color-primary-soft);
  color: var(--color-primary);
}

.stats-empty {
  margin-bottom: 32rpx;
}

.stats-status-badge {
  font-size: 22rpx;
  font-weight: 600;
  padding: 6rpx 20rpx;
  border-radius: 40rpx;
  border: 3rpx solid;
  display: inline-flex;
  align-items: center;
}

.stats-status-badge.recorded {
  background: var(--color-primary-soft);
  color: var(--color-primary);
  border-color: var(--color-primary);
}

.stats-status-badge.pending {
  background: var(--color-accent-soft);
  color: var(--color-accent);
  border-color: var(--color-accent);
}

.manual-close-section {
  margin: 48rpx 0 32rpx;
  padding: 0 32rpx;
  display: flex;
  flex-direction: column;
}

.manual-close-hint {
  text-align: center;
  font-size: 24rpx;
  color: var(--color-text-muted);
  margin-top: 16rpx;
}
</style>
