<script setup lang="ts">
import { ref, computed } from 'vue'
import { onMounted } from 'vue'
import { useUniformStats } from '@/views/admin/hooks/useUniformStats'
import type { UniformStatsPlayer, UniformListStats } from '@/views/admin/hooks/useUniformStats'
import { useUserStore } from '@/stores/user'
import { toast, toastSuccess } from '@/utils/feedback'

const userStore = useUserStore()
const {
  loading,
  saving,
  list,
  total,
  page,
  limit,
  search,
  savingRows,
  stats,
  fetchList,
  updateUniform,
  handlePageChange,
  handleSearch,
} = useUniformStats()

const isEditable = computed(() => {
  const role = userStore.userInfo.role
  return role === 'admin' || role === 'editor'
})

const sizes = ['S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'] as const

function getSizeCount(size: (typeof sizes)[number]): number {
  const key = `count_${size}` as keyof UniformListStats
  return (stats.value[key] as number) || 0
}

function formatLastMatchDate(dateStr: string | null): string {
  if (!dateStr) return '暂无参赛记录'
  // Date format: "2026-06-25 20:00:00" -> just take date: "2026-06-25"
  return dateStr.split(' ')[0]
}

// Edit Dialog states
const showEditDialog = ref(false)
const editingPlayer = ref<UniformStatsPlayer | null>(null)
const editHeight = ref('')
const editWeight = ref('')
const editSize = ref('')

const sizeOptions = [
  { label: 'S', value: 'S' },
  { label: 'M', value: 'M' },
  { label: 'L', value: 'L' },
  { label: 'XL', value: 'XL' },
  { label: 'XXL', value: 'XXL' },
  { label: '3XL', value: '3XL' },
  { label: '4XL', value: '4XL' },
]

function openEdit(player: UniformStatsPlayer) {
  if (!isEditable.value) {
    toast('仅管理员或记录员可修改')
    return
  }
  editingPlayer.value = player
  editHeight.value = player.height !== null ? String(player.height) : ''
  editWeight.value = player.weight !== null ? String(player.weight) : ''
  editSize.value = player.shirt_size || ''
  showEditDialog.value = true
}

async function handleSave() {
  if (!editingPlayer.value) return

  const h = editHeight.value.trim() ? parseInt(editHeight.value, 10) : null
  const w = editWeight.value.trim() ? parseFloat(editWeight.value) : null
  const s = editSize.value || null

  if (h !== null && (isNaN(h) || h < 50 || h > 250)) {
    toast('身高必须是 50 到 250 之间的数字')
    return
  }

  if (w !== null && (isNaN(w) || w < 20 || w > 200)) {
    toast('体重必须是 20 到 200 之间的数字')
    return
  }

  const success = await updateUniform(editingPlayer.value.id, {
    height: h,
    weight: w,
    shirt_size: s,
  })

  if (success) {
    toastSuccess('数据保存成功 ⚽')
    showEditDialog.value = false
    fetchList()
  }
}

const totalPages = computed(() => Math.ceil(total.value / limit.value) || 1)

onMounted(() => {
  fetchList()
})
</script>

<template>
  <view class="uniform-page">
    <view class="dashboard-layout">
      <view class="dashboard-main">
        <!-- Mobile Search & Filter -->
        <view class="mobile-search-bar glass-card">
          <view class="search-input-wrap">
            <wd-icon name="search" size="16px" color="var(--color-primary)" />
            <wd-input
              v-model="search"
              no-border
              placeholder="搜索姓名/昵称..."
              clearable
              custom-class="search-inner"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
          </view>
          <wd-button size="small" custom-class="search-btn gradient-btn" @click="handleSearch">
            搜索
          </wd-button>
        </view>

        <!-- Loading State -->
        <wd-loading v-if="loading && list.length === 0" custom-class="page-loading" vertical>
          加载中...
        </wd-loading>

        <!-- Main Content -->
        <view v-else class="data-container">
          <!-- Mobile Card List View -->
          <view class="mobile-card-list">
            <view v-for="player in list" :key="player.id" class="player-card glass-card">
              <view class="card-header">
                <text class="jersey-badge">
                  #{{ player.jersey_number !== null ? player.jersey_number : '无' }}
                </text>
                <view class="card-title-wrap">
                  <text class="card-name">{{ player.nickname || player.username }}</text>
                  <text class="card-username">@{{ player.username }}</text>
                </view>
                <wd-button
                  v-if="isEditable"
                  size="small"
                  plain
                  @click="openEdit(player)"
                >
                  修改
                </wd-button>
                <text
                  v-else-if="savingRows[player.id]"
                  class="saving-hint"
                >{{ savingRows[player.id] === 'saved' ? '已保存' : '' }}</text>
              </view>
              <view class="card-body">
                <view class="card-info-item">
                  <text class="info-lbl">身高:</text>
                  <text class="info-val">{{ player.height !== null ? `${player.height} cm` : '-' }}</text>
                </view>
                <view class="card-info-item">
                  <text class="info-lbl">体重:</text>
                  <text class="info-val">{{ player.weight !== null ? `${player.weight} kg` : '-' }}</text>
                </view>
                <view class="card-info-item">
                  <text class="info-lbl">尺码:</text>
                  <text class="info-val">
                    <text v-if="player.shirt_size" class="size-badge">{{ player.shirt_size }}</text>
                    <text v-else>-</text>
                  </text>
                </view>
                <view class="card-info-item date-item">
                  <text class="info-lbl">最近参赛:</text>
                  <text class="info-val">{{ formatLastMatchDate(player.last_match_date) }}</text>
                </view>
              </view>
            </view>
            <view v-if="list.length === 0" class="empty-card glass-card">
              暂无匹配的球员数据
            </view>
          </view>

          <!-- Pagination -->
          <view class="mobile-pagination-wrap">
            <wd-pagination
              v-model="page"
              :total-page="totalPages"
              :show-icon="true"
              custom-class="custom-pagination"
              @change="handlePageChange"
            />
            <view class="pagination-info">
              <text>共 {{ total }} 人，当前第 {{ page }} / {{ totalPages }} 页</text>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- Edit Sizing Dialog -->
    <wd-popup v-model="showEditDialog" position="bottom" closable safe-area-inset-bottom custom-class="light-popup edit-popup-sheet">
      <view class="popup-wrapper">
        <view class="popup-hdr">
          <text class="popup-title">录入数据 ({{ editingPlayer?.nickname || editingPlayer?.username }})</text>
        </view>

        <view class="popup-bdy">
          <view class="field-group">
            <text class="field-lbl">身高 (cm)</text>
            <view class="custom-field">
              <wd-input
                v-model="editHeight"
                no-border
                placeholder="请输入身高，如 175"
                custom-class="inner-input"
              />
            </view>
          </view>

          <view class="field-group">
            <text class="field-lbl">体重 (kg)</text>
            <view class="custom-field">
              <wd-input
                v-model="editWeight"
                no-border
                placeholder="请输入体重，如 72.5"
                custom-class="inner-input"
              />
            </view>
          </view>

          <view class="field-group">
            <text class="field-lbl">队服尺码</text>
            <wd-picker
              v-model="editSize"
              :columns="sizeOptions"
              placeholder="请选择队服尺码"
              custom-class="size-picker"
            />
          </view>
        </view>

        <view class="popup-ftr">
          <wd-button block custom-class="save-btn gradient-btn" :loading="saving" @click="handleSave">
            提 交 变 更
          </wd-button>
        </view>
      </view>
    </wd-popup>
  </view>
</template>

<style scoped>
.uniform-page {
  /* Light Theme overrides（对齐 H5 UniformStatsPage 的页面级亮色主题） */
  --color-bg: #F8FAFC;
  --color-bg-card: #FFFFFF;
  --color-bg-elevated: #F1F5F9;
  --color-bg-input: #E2E8F0;
  --color-text: #0F172A;
  --color-text-secondary: #475569;
  --color-text-muted: #94A3B8;
  --color-border: #E2E8F0;
  --color-divider: #E2E8F0;
  --glass-border: rgba(0, 0, 0, 0.06);
  --glass-bg: rgba(255, 255, 255, 0.75);
  --glass-shadow: 0 16rpx 64rpx rgba(148, 163, 184, 0.08);

  min-height: 100vh;
  background: var(--color-bg);
  color: var(--color-text);
  display: flex;
  flex-direction: column;
}

.dashboard-layout {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  padding: 40rpx;
}

.dashboard-main {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

/* Mobile Search Bar */
.mobile-search-bar {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 20rpx 24rpx;
  margin-bottom: 24rpx;
}

.search-input-wrap {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 12rpx;
  background: var(--color-bg-card);
  border-radius: var(--radius-sm);
  padding: 8rpx 20rpx;
}

.search-btn {
  flex-shrink: 0;
}

.page-loading {
  display: flex;
  justify-content: center;
  padding: 120rpx 0;
}

/* Mobile Card List */
.mobile-card-list {
  display: flex;
  flex-direction: column;
  gap: 24rpx;
}

.player-card {
  padding: 28rpx 32rpx;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding-bottom: 20rpx;
  border-bottom: 2rpx solid var(--color-border);
}

.jersey-badge {
  font-size: 26rpx;
  font-weight: 800;
  color: var(--color-primary);
  background: rgba(16, 185, 129, 0.1);
  padding: 8rpx 16rpx;
  border-radius: 12rpx;
  flex-shrink: 0;
}

.card-title-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.card-name {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-username {
  font-size: 24rpx;
  color: var(--color-text-muted);
}

.card-body {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16rpx;
  padding-top: 20rpx;
}

.card-info-item {
  display: flex;
  align-items: center;
  gap: 8rpx;
  font-size: 26rpx;
}

.date-item {
  grid-column: 1 / -1;
}

.info-lbl {
  color: var(--color-text-muted);
}

.info-val {
  color: var(--color-text);
  font-weight: 500;
}

.size-badge {
  display: inline-block;
  font-size: 22rpx;
  font-weight: 700;
  padding: 2rpx 16rpx;
  border-radius: 8rpx;
  background: rgba(99, 102, 241, 0.1);
  color: #818CF8;
}

.saving-hint {
  font-size: 24rpx;
  color: var(--color-primary);
}

.empty-card {
  padding: 80rpx 40rpx;
  text-align: center;
  color: var(--color-text-muted);
  font-size: 28rpx;
}

/* Pagination */
.mobile-pagination-wrap {
  margin-top: 32rpx;
}

.pagination-info {
  text-align: center;
  font-size: 24rpx;
  color: var(--color-text-muted);
  margin-top: 16rpx;
}

/* Edit Popup */
.popup-wrapper {
  display: flex;
  flex-direction: column;
  background: var(--color-bg-card);
  border-radius: 32rpx 32rpx 0 0;
  padding-bottom: env(safe-area-inset-bottom);
}

.popup-hdr {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 40rpx;
  border-bottom: 2rpx solid var(--color-border);
}

.popup-title {
  font-size: 34rpx;
  font-weight: 700;
  color: var(--color-text);
}

.popup-bdy {
  padding: 40rpx;
  display: flex;
  flex-direction: column;
  gap: 32rpx;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.field-lbl {
  font-size: 26rpx;
  font-weight: 600;
  color: var(--color-text-secondary);
}

.custom-field {
  background: var(--color-bg-input);
  border-radius: var(--radius-md);
  padding: 6rpx 14rpx;
}

.popup-ftr {
  padding: 32rpx 40rpx;
}
</style>

<style lang="scss">
.edit-popup-sheet {
  background: transparent;
}

.light-popup .inner-input {
  background: transparent !important;
}

.custom-pagination .wd-pagination__num {
  color: var(--color-text);
}
</style>
