<script setup lang="ts">
import { computed } from 'vue'
import { useMatchCreate } from '@/views/match/hooks/useMatchCreate'

const {
  branchStore,
  branchId,
  title,
  location,
  maxPlayers,
  costPerPerson,
  description,
  matchType,
  submitting,
  showStartPicker,
  showEndTimePicker,
  startTimestamp,
  endTimeStr,
  displayDate,
  displayEndTime,
  onStartConfirm,
  onEndTimeConfirm,
  handleSubmit,
} = useMatchCreate()

const selectedBranchIndex = computed(() => {
  const idx = branchStore.branchList.findIndex((b) => b.id === branchId.value)
  return idx >= 0 ? idx : 0
})

const selectedBranchName = computed(() => {
  const b = branchStore.branchList.find((item) => item.id === branchId.value)
  return b ? b.name : '请选择分舵'
})

function handleBranchChange(e: any) {
  const idx = Number(e.detail.value)
  const target = branchStore.branchList[idx]
  if (target) {
    branchId.value = target.id
  }
}

const typeOptions = [
  { label: '⚽ 友谊赛', value: 'friendly' },
  { label: '🏆 联赛', value: 'league' },
  { label: '🥇 杯赛', value: 'cup' },
] as const

const minDate = new Date(new Date().setHours(0, 0, 0, 0)).getTime()
const maxDate = new Date().getTime() + 365 * 24 * 3600 * 1000
</script>

<template>
  <view class="create-page">
    <view class="create-content">
      <!-- Form -->
      <view class="form-section glass-card">
        <view class="section-label">
          <wd-icon name="edit" size="16px" color="var(--color-primary)" />
          <text>基本信息</text>
        </view>

        <view class="field-group">
          <text class="field-label">比赛标题</text>
          <view class="custom-field">
            <wd-input
              v-model="title"
              no-border
              placeholder="给这场比赛取个名字"
              :maxlength="50"
              clearable
              custom-class="inner-input"
            />
          </view>
        </view>

        <view class="field-group">
          <text class="field-label">发布分舵</text>
          <picker
            mode="selector"
            :range="branchStore.branchList"
            range-key="name"
            :value="selectedBranchIndex"
            @change="handleBranchChange"
          >
            <view class="custom-field picker-field">
              <wd-icon name="location" size="18px" color="var(--color-primary)" custom-class="field-icon" />
              <text class="picker-value">
                {{ selectedBranchName }}
              </text>
              <wd-icon name="arrow-down" size="14px" color="var(--color-text-muted)" />
            </view>
          </picker>
        </view>

        <view class="field-group">
          <text class="field-label">开始时间</text>
          <wd-datetime-picker
            v-model="startTimestamp"
            type="datetime"
            :min-date="minDate"
            :max-date="maxDate"
            title="选择日期和时间"
            @confirm="onStartConfirm"
          >
            <view class="custom-field picker-field">
              <wd-icon name="calendar" size="18px" color="var(--color-primary)" custom-class="field-icon" />
              <text class="picker-value" :class="{ placeholder: !displayDate }">
                {{ displayDate || '选择比赛日期和时间' }}
              </text>
              <wd-icon name="arrow-down" size="14px" color="var(--color-text-muted)" />
            </view>
          </wd-datetime-picker>
        </view>

        <view class="field-group">
          <text class="field-label">结束时间</text>
          <wd-datetime-picker
            v-model="endTimeStr"
            type="time"
            title="选择结束时间"
            @confirm="onEndTimeConfirm"
          >
            <view class="custom-field picker-field">
              <wd-icon name="time" size="18px" color="var(--color-primary)" custom-class="field-icon" />
              <text class="picker-value" :class="{ placeholder: !displayEndTime }">
                {{ displayEndTime || '选择比赛结束时间 (选填)' }}
              </text>
              <wd-icon name="arrow-down" size="14px" color="var(--color-text-muted)" />
            </view>
          </wd-datetime-picker>
        </view>

        <view class="field-group">
          <text class="field-label">比赛地点</text>
          <view class="custom-field location-field">
            <wd-icon name="location" size="18px" color="var(--color-primary)" />
            <wd-input
              v-model="location"
              no-border
              placeholder="输入场地名称或地址"
              custom-class="inner-input"
            />
          </view>
        </view>
      </view>

      <view class="form-section glass-card">
        <view class="section-label">
          <wd-icon name="setting" size="16px" color="var(--color-accent)" />
          <text>比赛设置</text>
        </view>

        <view class="field-group">
          <text class="field-label">最大人数</text>
          <view class="stepper-field">
            <wd-input-number v-model="maxPlayers" :min="2" :max="50" />
            <text class="stepper-hint">{{ maxPlayers }} 人</text>
          </view>
        </view>

        <view class="field-group">
          <text class="field-label">费用（元/人）</text>
          <view class="stepper-field">
            <wd-input-number v-model="costPerPerson" :min="0" :max="9999" :step="5" />
            <text class="stepper-hint">
              {{ costPerPerson > 0 ? `¥${costPerPerson}` : '免费' }}
            </text>
          </view>
        </view>
      </view>

      <view class="form-section glass-card">
        <view class="section-label">
          <wd-icon name="flag" size="16px" color="#818CF8" />
          <text>比赛类型</text>
        </view>

        <view class="type-selector">
          <view
            v-for="opt in typeOptions"
            :key="opt.value"
            class="type-option"
            :class="{ active: matchType === opt.value }"
            @click="matchType = opt.value"
          >
            {{ opt.label }}
          </view>
        </view>
      </view>

      <view class="form-section glass-card">
        <view class="section-label">
          <wd-icon name="file" size="16px" color="#818CF8" />
          <text>补充说明</text>
        </view>

        <view class="field-group">
          <view class="custom-field textarea-wrap">
            <wd-textarea
              v-model="description"
              no-border
              placeholder="比赛规则、注意事项等（选填）"
              :maxlength="500"
              show-word-limit
              custom-class="inner-textarea"
            />
          </view>
        </view>
      </view>

      <!-- Submit -->
      <wd-button
        block
        :loading="submitting"
        loading-text="创建中..."
        custom-class="submit-btn gradient-btn"
        @click="handleSubmit"
      >
        ⚽ 创建比赛
      </wd-button>

      <view class="bottom-spacer"></view>
    </view>
  </view>
</template>

<style scoped>
.create-page {
  min-height: 100vh;
  background: var(--color-bg);
}

.create-content {
  padding: 32rpx 40rpx;
}

/* Form Sections */
.form-section {
  padding: 40rpx;
  margin-bottom: 32rpx;
}

.section-label {
  display: flex;
  align-items: center;
  gap: 16rpx;
  font-size: 30rpx;
  font-weight: 700;
  color: var(--color-text);
  margin-bottom: 36rpx;
}

.field-group {
  margin-bottom: 32rpx;
}

.field-group:last-child {
  margin-bottom: 0;
}

.field-label {
  display: block;
  font-size: 26rpx;
  font-weight: 600;
  color: var(--color-text-secondary);
  margin-bottom: 16rpx;
  padding-left: 4rpx;
}

.custom-field {
  background: var(--color-bg-input);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.picker-field {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 24rpx 28rpx;
}

.picker-value {
  flex: 1;
  font-size: 28rpx;
  color: var(--color-text);
}

.picker-value.placeholder {
  color: var(--color-text-muted);
}

.textarea-wrap {
  padding: 8rpx;
}

/* Stepper */
.stepper-field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20rpx 28rpx;
  background: var(--color-bg-input);
  border-radius: var(--radius-md);
}

.stepper-hint {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--color-primary);
}

/* Submit */
.submit-btn {
  margin-top: 16rpx;
}

.bottom-spacer {
  height: 80rpx;
}

/* Type Selector */
.type-selector {
  display: flex;
  gap: 20rpx;
}

.type-option {
  flex: 1;
  text-align: center;
  padding: 20rpx 16rpx;
  border-radius: var(--radius-md);
  background: var(--color-bg-input);
  color: var(--color-text-secondary);
  font-size: 26rpx;
  font-weight: 600;
  border: 3rpx solid transparent;
}

.type-option.active {
  background: rgba(16, 185, 129, 0.1);
  color: var(--color-primary);
  border-color: var(--color-primary);
  box-shadow: 0 4rpx 16rpx rgba(16, 185, 129, 0.15);
}
</style>

<style lang="scss">
/* wot 组件内部覆盖：需全局（非 scoped）作用域才能作用到组件内部（addGlobalClass） */
.inner-input {
  background: transparent !important;
}

.inner-textarea {
  background: transparent !important;
  width: 100%;
}

.location-field {
  display: flex;
  align-items: center;
  padding: 0 14rpx 0 24rpx;

  .inner-input {
    flex: 1;
  }
}
</style>
