<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { useUniformStats } from './hooks/useUniformStats'
import type { UniformStatsPlayer, UniformListStats } from './hooks/useUniformStats'
import { useUserStore } from '@/stores/user'

const router = useRouter()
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
  handleSearch
} = useUniformStats()

const isEditable = computed(() => {
  const role = userStore.userInfo.role
  return role === 'admin' || role === 'editor'
})

let originalValue: number | string | null = null

function onCellFocus(val: number | string | null) {
  originalValue = val
}

async function onCellBlur(player: any, field: 'height' | 'weight') {
  let val = player[field]
  
  if (val === '' || val === null || val === undefined) {
    val = null
  } else {
    val = Number(val)
  }
  
  if (val === originalValue) return

  if (field === 'height' && val !== null) {
    if (isNaN(val) || val < 50 || val > 250) {
      showToast('身高必须是 50 到 250 之间的数字')
      player.height = originalValue
      return
    }
    player.height = val
  }

  if (field === 'weight' && val !== null) {
    if (isNaN(val) || val < 20 || val > 200) {
      showToast('体重必须是 20 到 200 之间的数字')
      player.weight = originalValue
      return
    }
    player.weight = val
  }

  const success = await updateUniform(player.id, {
    height: player.height,
    weight: player.weight,
    shirt_size: player.shirt_size
  })
  if (success) {
    const fieldName = field === 'height' ? '身高' : '体重'
    showToast({
      message: `${player.nickname || player.username} 的${fieldName}已修改成功 ⚽`,
      type: 'success'
    })
  }
}

async function onSizeChange(player: any) {
  const success = await updateUniform(player.id, {
    height: player.height,
    weight: player.weight,
    shirt_size: player.shirt_size
  })
  if (success) {
    showToast({
      message: `${player.nickname || player.username} 的队服尺码已修改成功 ⚽`,
      type: 'success'
    })
  }
}

// Edit Dialog states
const showEditDialog = ref(false)
const editingPlayer = ref<UniformStatsPlayer | null>(null)
const editHeight = ref('')
const editWeight = ref('')
const editSize = ref('')
const showSizePicker = ref(false)

const sizeOptions = [
  { text: 'S', value: 'S' },
  { text: 'M', value: 'M' },
  { text: 'L', value: 'L' },
  { text: 'XL', value: 'XL' },
  { text: 'XXL', value: 'XXL' },
  { text: '3XL', value: '3XL' },
  { text: '4XL', value: '4XL' }
]

const sizes = ['S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'] as const

function getSizeCount(size: typeof sizes[number]): number {
  const key = `count_${size}` as keyof UniformListStats
  return stats.value[key] as number || 0
}

function formatLastMatchDate(dateStr: string | null): string {
  if (!dateStr) return '暂无参赛记录'
  // Date format: "2026-06-25 20:00:00" -> just take date: "2026-06-25"
  return dateStr.split(' ')[0]
}

function openEdit(player: UniformStatsPlayer) {
  editingPlayer.value = player
  editHeight.value = player.height !== null ? String(player.height) : ''
  editWeight.value = player.weight !== null ? String(player.weight) : ''
  editSize.value = player.shirt_size || ''
  showEditDialog.value = true
}

function onSizeConfirm({ selectedValues }: { selectedValues: string[] }) {
  if (selectedValues && selectedValues[0]) {
    editSize.value = selectedValues[0]
  }
  showSizePicker.value = false
}

async function handleSave() {
  if (!editingPlayer.value) return

  const h = editHeight.value.trim() ? parseInt(editHeight.value, 10) : null
  const w = editWeight.value.trim() ? parseFloat(editWeight.value) : null
  const s = editSize.value || null

  if (h !== null && (isNaN(h) || h < 50 || h > 250)) {
    showToast('身高必须是 50 到 250 之间的数字')
    return
  }

  if (w !== null && (isNaN(w) || w < 20 || w > 200)) {
    showToast('体重必须是 20 到 200 之间的数字')
    return
  }

  const success = await updateUniform(editingPlayer.value.id, {
    height: h,
    weight: w,
    shirt_size: s
  })

  if (success) {
    showToast({ message: '数据保存成功 ⚽', type: 'success' })
    showEditDialog.value = false
    fetchList()
  }
}

onMounted(() => {
  fetchList()
})
</script>


<template>
  <div class="uniform-page">
    <!-- Nav Bar -->
    <van-nav-bar
      title="队服与体能数据统计"
      left-arrow
      @click-left="router.back()"
      class="custom-nav-bar"
    />

    <div class="dashboard-layout">
      <!-- Upper Pane wrapping sidebar and main content table -->
      <div class="dashboard-upper-pane">
        <!-- Left Panel: Sidebar (Desktop Only) -->
        <aside class="dashboard-sidebar glass-card">
        <!-- 1. Search Box -->
        <div class="sidebar-section">
          <h3 class="section-title">球员搜索</h3>
          <div class="sidebar-search-box">
            <van-field
              v-model="search"
              placeholder="搜索姓名/昵称..."
              clearable
              class="search-input"
              @keyup.enter="handleSearch"
              @clear="handleSearch"
            >
              <template #left-icon>
                <van-icon name="search" color="var(--color-primary)" />
              </template>
            </van-field>
            <van-button class="search-btn gradient-btn" @click="handleSearch">
              搜索
            </van-button>
          </div>
        </div>

        <!-- 2. Sizing Stats Summary -->
        <div class="sidebar-section">
          <h3 class="section-title">全队统计汇总</h3>
          
          <div class="stats-grid">
            <div class="stat-card">
              <span class="stat-lbl">平均身高</span>
              <span class="stat-val">{{ stats.avg_height ? `${stats.avg_height} cm` : '-' }}</span>
            </div>
            <div class="stat-card">
              <span class="stat-lbl">平均体重</span>
              <span class="stat-val">{{ stats.avg_weight ? `${stats.avg_weight} kg` : '-' }}</span>
            </div>
          </div>

          <h4 class="sub-section-title">队服尺码分布 (共 {{ total }} 人)</h4>
          <div class="size-distribution">
            <div class="size-row" v-for="size in sizes" :key="size">
              <span class="size-name">{{ size }}</span>
              <div class="size-progress-bar-bg">
                <div 
                  class="size-progress-bar-fill"
                  :style="{ width: `${total > 0 ? (getSizeCount(size) / total) * 100 : 0}%` }"
                ></div>
              </div>
              <span class="size-count">{{ getSizeCount(size) }}人</span>
            </div>
          </div>
        </div>


      </aside>

      <!-- Right Panel: Main Content -->
      <main class="dashboard-main">
        <!-- Mobile Search & Filter (Mobile Only) -->
        <div class="mobile-search-bar glass-card">
          <van-field
            v-model="search"
            placeholder="搜索姓名/昵称..."
            clearable
            class="search-input"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          >
            <template #left-icon>
              <van-icon name="search" color="var(--color-primary)" />
            </template>
          </van-field>
          <van-button class="search-btn gradient-btn" @click="handleSearch">
            搜索
          </van-button>
        </div>

        <!-- Loading State -->
        <van-loading v-if="loading && list.length === 0" class="page-loading" size="32px" vertical>
          加载中...
        </van-loading>

        <!-- Main Content -->
        <div v-else class="data-container">
          <!-- Desktop Grid View (Wide Screens) -->
          <div class="desktop-table-wrapper glass-card">
            <table class="desktop-table">
              <thead>
                <tr>
                  <th width="80px">球衣号</th>
                  <th>姓名 (昵称)</th>
                  <th width="120px">身高 (cm)</th>
                  <th width="120px">体重 (kg)</th>
                  <th width="120px">队服尺码</th>
                  <th>最近一次参赛时间</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="player in list" :key="player.id">
                  <td class="jersey-col">
                    <span class="jersey-badge">
                      #{{ player.jersey_number !== null ? player.jersey_number : '无' }}
                    </span>
                  </td>
                  <td class="name-col">
                    <div class="player-name">{{ player.nickname || player.username }}</div>
                    <div class="player-username">@{{ player.username }}</div>
                  </td>
                  
                  <!-- Height Input Cell -->
                  <td class="input-cell">
                    <input
                      v-model.number="player.height"
                      type="number"
                      placeholder="-"
                      class="excel-input"
                      :disabled="!isEditable"
                      @focus="onCellFocus(player.height)"
                      @blur="onCellBlur(player, 'height')"
                    />
                  </td>
                  
                  <!-- Weight Input Cell -->
                  <td class="input-cell">
                    <input
                      v-model.number="player.weight"
                      type="number"
                      step="0.1"
                      placeholder="-"
                      class="excel-input"
                      :disabled="!isEditable"
                      @focus="onCellFocus(player.weight)"
                      @blur="onCellBlur(player, 'weight')"
                    />
                  </td>
                  
                  <!-- Shirt Size Dropdown Cell -->
                  <td class="input-cell">
                    <select
                      v-model="player.shirt_size"
                      class="excel-select"
                      :disabled="!isEditable"
                      @change="onSizeChange(player)"
                    >
                      <option :value="null">未选择</option>
                      <option v-for="opt in sizeOptions" :key="opt.value" :value="opt.value">
                        {{ opt.text }}
                      </option>
                    </select>
                  </td>
                  
                  <td class="date-col">
                    {{ formatLastMatchDate(player.last_match_date) }}
                  </td>
                </tr>
                <tr v-if="list.length === 0">
                  <td colspan="6" class="empty-row">
                    暂无匹配的球员数据
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Mobile Card List View (Narrow Screens) -->
          <div class="mobile-card-list">
            <div v-for="player in list" :key="player.id" class="player-card glass-card">
              <div class="card-header">
                <span class="jersey-badge">
                  #{{ player.jersey_number !== null ? player.jersey_number : '无' }}
                </span>
                <div class="card-title-wrap">
                  <div class="card-name">{{ player.nickname || player.username }}</div>
                  <div class="card-username">@{{ player.username }}</div>
                </div>
                <van-button size="small" class="edit-row-btn" @click="openEdit(player)">
                  修改
                </van-button>
              </div>
              <div class="card-body">
                <div class="card-info-item">
                  <span class="info-lbl">身高:</span>
                  <span class="info-val">{{ player.height !== null ? `${player.height} cm` : '-' }}</span>
                </div>
                <div class="card-info-item">
                  <span class="info-lbl">体重:</span>
                  <span class="info-val">{{ player.weight !== null ? `${player.weight} kg` : '-' }}</span>
                </div>
                <div class="card-info-item">
                  <span class="info-lbl">尺码:</span>
                  <span class="info-val">
                    <span v-if="player.shirt_size" class="size-badge">{{ player.shirt_size }}</span>
                    <span v-else>-</span>
                  </span>
                </div>
                <div class="card-info-item date-item">
                  <span class="info-lbl">最近参赛:</span>
                  <span class="info-val">{{ formatLastMatchDate(player.last_match_date) }}</span>
                </div>
              </div>
            </div>
            <div v-if="list.length === 0" class="empty-card glass-card">
              暂无匹配的球员数据
            </div>
          </div>

          <!-- Mobile Pagination (Mobile Only) -->
          <div class="mobile-pagination-wrap">
            <van-pagination
              v-model="page"
              :total-items="total"
              :items-per-page="limit"
              mode="simple"
              @change="handlePageChange"
              class="custom-pagination"
            />
            <div class="pagination-info">
              共 {{ total }} 人，当前第 {{ page }} / {{ Math.ceil(total / limit) || 1 }} 页
            </div>
          </div>

          <!-- Desktop Pagination (Desktop Only) -->
          <div class="desktop-pagination-wrap">
            <van-pagination
              v-model="page"
              :total-items="total"
              :items-per-page="limit"
              @change="handlePageChange"
              class="custom-pagination"
            />
            <div class="pagination-info">
              共 {{ total }} 人，当前第 {{ page }} / {{ Math.ceil(total / limit) || 1 }} 页
            </div>
          </div>
        </div>
      </main>
      </div>
    </div>

    <!-- Edit Sizing Dialog -->
    <van-popup
      v-model:show="showEditDialog"
      position="bottom"
      round
      class="light-popup edit-popup"
      :style="{ height: '60%' }"
    >
      <div class="popup-wrapper">
        <div class="popup-hdr">
          <h2>录入数据 ({{ editingPlayer?.nickname || editingPlayer?.username }})</h2>
          <van-icon name="cross" size="20" @click="showEditDialog = false" />
        </div>

        <div class="popup-bdy">
          <div class="field-group">
            <label class="field-lbl">身高 (cm)</label>
            <van-field
              v-model="editHeight"
              type="digit"
              placeholder="请输入身高，如 175"
              :border="false"
              class="custom-field"
            />
          </div>

          <div class="field-group">
            <label class="field-lbl">体重 (kg)</label>
            <van-field
              v-model="editWeight"
              type="number"
              placeholder="请输入体重，如 72.5"
              :border="false"
              class="custom-field"
            />
          </div>

          <div class="field-group">
            <label class="field-lbl">队服尺码</label>
            <van-field
              v-model="editSize"
              placeholder="请选择队服尺码"
              :border="false"
              class="custom-field"
              readonly
              is-link
              @click="showSizePicker = true"
            />
          </div>
        </div>

        <div class="popup-ftr">
          <van-button block class="save-btn gradient-btn" :loading="saving" @click="handleSave">
            提 交 变 更
          </van-button>
        </div>
      </div>
    </van-popup>

    <!-- Size Picker -->
    <van-popup
      v-model:show="showSizePicker"
      position="bottom"
      round
      class="light-popup"
    >
      <van-picker
        :columns="sizeOptions"
        @confirm="onSizeConfirm"
        @cancel="showSizePicker = false"
        confirm-button-text="确认"
        cancel-button-text="取消"
      />
    </van-popup>
  </div>
</template>

<style scoped>
.uniform-page {
  /* Light Theme overrides */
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
  --glass-shadow: 0 8px 32px rgba(148, 163, 184, 0.08);

  /* Vant overrides for this page */
  --van-background: var(--color-bg);
  --van-background-2: var(--color-bg-card);
  --van-background-3: var(--color-bg-elevated);
  --van-text-color: var(--color-text);
  --van-text-color-2: var(--color-text-secondary);
  --van-text-color-3: var(--color-text-muted);
  --van-border-color: var(--color-border);
  
  --van-nav-bar-background: var(--color-bg-card);
  --van-nav-bar-title-text-color: var(--color-text);
  --van-nav-bar-icon-color: var(--color-text);
  --van-popup-background: var(--color-bg-card);
  --van-dialog-background: var(--color-bg-card);
  --van-picker-background: var(--color-bg-card);
  --van-picker-option-text-color: var(--color-text);

  min-height: 100vh;
  background: var(--color-bg);
  color: var(--color-text);
  display: flex;
  flex-direction: column;
}

/* Custom Navigation Bar sizing for PC */
.custom-nav-bar {
  border-bottom: 1px solid var(--color-border);
}
@media (min-width: 769px) {
  .custom-nav-bar {
    height: 40px;
    line-height: 40px;
  }
  :deep(.custom-nav-bar .van-nav-bar__content) {
    height: 40px;
  }
  :deep(.custom-nav-bar .van-nav-bar__title) {
    font-size: 14px;
    font-weight: 600;
  }
  :deep(.custom-nav-bar .van-nav-bar__arrow) {
    font-size: 16px !important;
  }
}

/* Dashboard Split-Pane Layout */
.dashboard-layout {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 46px); /* Subtract Navbar height */
  overflow: hidden;
  box-sizing: border-box;
  padding: 20px;
  gap: 0;
}
@media (min-width: 769px) {
  .dashboard-layout {
    height: calc(100vh - 40px);
  }
  
  .dashboard-upper-pane {
    flex: 1;
    display: flex;
    flex-direction: row;
    gap: 20px;
    overflow: hidden;
    height: 100%;
    align-items: stretch;
  }
}

/* Left Sidebar (Desktop Only) */
.dashboard-sidebar {
  width: 300px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  overflow-y: auto;
  padding: 20px;
  flex-shrink: 0;
  border-radius: 6px;
  border: 1px solid var(--color-divider);
}
@media (min-width: 769px) {
  .dashboard-sidebar {
    height: 100%;
  }
}

.sidebar-section {
  border-bottom: 1px solid var(--color-divider);
  padding-bottom: 16px;
}

.sidebar-section:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.section-title {
  font-size: 14px;
  font-weight: 700;
  color: var(--color-text);
  margin: 0 0 12px 0;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.sub-section-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-secondary);
  margin: 16px 0 10px 0;
}

.sidebar-search-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.search-input {
  background: var(--color-bg-card) !important;
  border-radius: var(--radius-sm);
  padding: 6px 10px;
  border: 1px solid var(--color-border);
}

:deep(.search-input .van-field__control) {
  color: var(--color-text) !important;
  font-size: 13px;
}

.search-btn {
  height: 36px;
  font-weight: 700;
  font-size: 13px;
  border-radius: var(--radius-sm) !important;
}

.stats-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 12px;
}

.stat-card {
  background: var(--color-bg-elevated);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-sm);
  padding: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.stat-lbl {
  font-size: 11px;
  color: var(--color-text-muted);
}

.stat-val {
  font-size: 13px;
  font-weight: 700;
  color: var(--color-primary);
}

.size-distribution {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.size-row {
  display: flex;
  align-items: center;
  font-size: 11px;
  gap: 8px;
}

.size-name {
  width: 28px;
  font-weight: 600;
  color: var(--color-text-secondary);
}

.size-progress-bar-bg {
  flex: 1;
  height: 6px;
  background: var(--color-border);
  border-radius: 3px;
  overflow: hidden;
}

.size-progress-bar-fill {
  height: 100%;
  background: var(--gradient-primary);
  border-radius: 3px;
  transition: width 0.3s ease;
}

.size-count {
  width: 32px;
  text-align: right;
  color: var(--color-text-muted);
}

.pagination-sidebar-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.pagination-sidebar-wrap .custom-pagination {
  width: 100%;
}

.pagination-info {
  font-size: 11px;
  color: var(--color-text-muted);
}

/* Right Panel / Main Area */
.dashboard-main {
  flex: 1;
  min-width: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.mobile-search-bar {
  display: none;
}

.page-loading {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 200px;
  color: var(--color-text-secondary);
}

.data-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

/* Desktop Data Table with Sticky Headers */
.desktop-table-wrapper {
  flex: 1;
  overflow: auto;
  border-radius: 6px;
  border: 1px solid var(--color-divider);
  margin-bottom: 0; /* Align perfectly */
}


/* Scrollbar styling for table wrapper */
.desktop-table-wrapper::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

.desktop-table-wrapper::-webkit-scrollbar-track {
  background: transparent;
}

.desktop-table-wrapper::-webkit-scrollbar-thumb {
  background: var(--glass-border);
  border-radius: 3px;
}

.desktop-table-wrapper::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 0, 0, 0.1);
}

.desktop-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}

.desktop-table th,
.desktop-table td {
  padding: 8px 12px;
  border: 1px solid var(--color-divider);
  font-size: 13px;
  vertical-align: middle;
}

.desktop-table th {
  background: var(--color-bg-elevated);
  color: var(--color-text-secondary);
  font-weight: 600;
  position: sticky;
  top: 0;
  z-index: 10;
}

.desktop-table tr:hover td {
  background: rgba(0, 0, 0, 0.015);
}

.jersey-col {
  text-align: center;
}

.jersey-badge {
  display: inline-block;
  padding: 3px 8px;
  border-radius: 4px;
  background: rgba(16, 185, 129, 0.1);
  font-weight: 700;
  color: var(--color-primary-dark);
  font-size: 12px;
}

.name-col {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.player-name {
  font-weight: 600;
  color: var(--color-text);
  font-size: 14px;
}

.player-username {
  font-size: 11px;
  color: var(--color-text-muted);
}

.date-col {
  color: var(--color-text-secondary);
  font-size: 13px;
}

/* Excel Spreadsheet Inputs & Selects */
.input-cell {
  padding: 4px 6px !important;
}

.excel-input {
  width: 100%;
  height: 28px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 4px;
  color: var(--color-text);
  padding: 2px 6px;
  text-align: center;
  font-size: 13px;
  box-sizing: border-box;
  transition: all 0.15s;
}

.excel-input:hover {
  background: rgba(0, 0, 0, 0.02);
  border-color: rgba(0, 0, 0, 0.08);
}

.excel-input:focus {
  background: rgba(0, 0, 0, 0.04);
  border-color: var(--color-primary);
  outline: none;
  box-shadow: 0 0 4px rgba(16, 185, 129, 0.2);
}

.excel-select {
  width: 100%;
  height: 28px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 4px;
  color: var(--color-text);
  padding: 2px 6px;
  font-size: 13px;
  box-sizing: border-box;
  transition: all 0.15s;
  cursor: pointer;
  text-align: center;
  text-align-last: center;
  appearance: none;
  -webkit-appearance: none;
}

.excel-select:hover {
  background: rgba(0, 0, 0, 0.02);
  border-color: rgba(0, 0, 0, 0.08);
}

.excel-select:focus {
  background: rgba(0, 0, 0, 0.04);
  border-color: var(--color-primary);
  outline: none;
  box-shadow: 0 0 4px rgba(16, 185, 129, 0.2);
}

.excel-select option {
  background: #FFFFFF;
  color: var(--color-text);
}

/* Sync Status Indicators */
.status-col {
  text-align: center;
}

.status-indicator {
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.status-indicator.saving {
  color: var(--color-text-secondary);
}

.status-indicator.saved {
  color: #10B981;
  font-weight: 500;
}

.status-indicator.error {
  color: #EF4444;
  font-weight: 500;
}

.status-indicator.empty {
  color: var(--color-text-muted);
}

.inline-loading {
  color: var(--color-text-secondary);
}

.empty-row {
  text-align: center;
  color: var(--color-text-muted);
  padding: 40px !important;
}

/* Mobile Pagination */
.mobile-pagination-wrap {
  display: none;
}

/* Mobile Card View */
.mobile-card-list {
  display: none;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 24px;
  overflow-y: auto;
}

.player-card {
  padding: 16px;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--color-divider);
  padding-bottom: 10px;
}

.card-title-wrap {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.card-name {
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text);
}

.card-username {
  font-size: 12px;
  color: var(--color-text-muted);
}

.card-body {
  display: flex;
  flex-wrap: wrap;
  row-gap: 8px;
  column-gap: 24px;
}

.card-info-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
}

.info-lbl {
  color: var(--color-text-muted);
}

.info-val {
  color: var(--color-text);
  font-weight: 500;
}

.date-item {
  width: 100%;
  border-top: 1px dashed var(--color-divider);
  padding-top: 8px;
  margin-top: 4px;
}

.empty-card {
  text-align: center;
  color: var(--color-text-muted);
  padding: 30px;
  font-size: 14px;
}

/* Popup and Form Sizing */
.popup-wrapper {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 20px 0;
}

.popup-hdr {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 20px 16px;
  border-bottom: 1px solid var(--color-divider);
}

.popup-hdr h2 {
  font-size: 18px;
  font-weight: 700;
  margin: 0;
}

.popup-bdy {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.popup-ftr {
  padding: 16px 20px;
  border-top: 1px solid var(--color-divider);
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.field-lbl {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text-secondary);
}

:deep(.custom-field) {
  background: var(--color-bg-card) !important;
  border-radius: var(--radius-sm);
  padding: 10px 14px;
}

:deep(.custom-field .van-field__control) {
  color: var(--color-text) !important;
}

:deep(.custom-field::after) {
  display: none !important;
}

:global(.light-popup) {
  --color-bg-card: #FFFFFF !important;
  --color-bg-elevated: #F1F5F9 !important;
  --color-bg-input: #F1F5F9 !important;
  --color-text: #0F172A !important;
  --color-text-secondary: #475569 !important;
  --color-text-muted: #94A3B8 !important;
  --color-border: #E2E8F0 !important;
  --color-divider: #E2E8F0 !important;
  
  --van-popup-background: var(--color-bg-card) !important;
  --van-dialog-background: var(--color-bg-card) !important;
  --van-picker-background: var(--color-bg-card) !important;
  --van-picker-option-text-color: var(--color-text) !important;
  --van-field-input-text-color: var(--color-text) !important;
  --van-field-label-color: var(--color-text-secondary) !important;

  background: var(--color-bg-card) !important;
  color: var(--color-text) !important;
}

:global(.light-popup .van-picker__mask) {
  background-image: linear-gradient(180deg, rgba(255, 255, 255, 0.9), rgba(255, 255, 255, 0.4)), linear-gradient(0deg, rgba(255, 255, 255, 0.9), rgba(255, 255, 255, 0.4)) !important;
}

:global(.light-popup .van-picker__frame) {
  border-top: 1px solid var(--color-border) !important;
  border-bottom: 1px solid var(--color-border) !important;
}

:global(.light-popup .custom-field) {
  background: var(--color-bg-input) !important;
  border: 1px solid var(--color-border) !important;
}

:global(.light-popup .custom-field .van-field__control) {
  color: var(--color-text) !important;
}

.save-btn {
  height: 46px;
  font-size: 16px;
  font-weight: 700;
  border-radius: var(--radius-md) !important;
}

/* Desktop Pagination Center Alignment */
.desktop-pagination-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  margin-top: 16px;
  gap: 6px;
}

@media (max-width: 768px) {
  .desktop-pagination-wrap {
    display: none;
  }
}

:deep(.custom-pagination .van-pagination__item) {
  background: var(--color-bg-card) !important;
  color: var(--color-text) !important;
  border: 1px solid var(--color-border) !important;
}

:deep(.custom-pagination .van-pagination__item--active) {
  background: var(--color-primary) !important;
  color: #ffffff !important;
  border-color: var(--color-primary) !important;
}

:deep(.custom-pagination .van-pagination__item--disabled) {
  background: var(--color-bg-elevated) !important;
  color: var(--color-text-muted) !important;
  opacity: 0.6;
}

/* Responsiveness Media Queries */
@media (max-width: 768px) {
  .dashboard-layout {
    flex-direction: column;
    height: auto;
    overflow: visible;
    padding: 12px;
    gap: 12px;
  }
  
  .dashboard-sidebar {
    display: none;
  }
  
  .dashboard-main {
    height: auto;
  }
  
  .mobile-search-bar {
    display: flex;
    gap: 10px;
    padding: 12px;
    margin-bottom: 12px;
    align-items: center;
  }
  
  .mobile-search-bar .van-field {
    flex: 1;
  }
  
  .desktop-table-wrapper {
    display: none;
  }
  
  .mobile-card-list {
    display: flex;
  }
  
  .mobile-pagination-wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    margin-top: 16px;
    padding-bottom: 20px;
  }
}
</style>
