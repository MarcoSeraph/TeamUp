<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useMatchCreate } from './hooks/useMatchCreate'

const router = useRouter()
const {
  title,
  location,
  maxPlayers,
  costPerPerson,
  description,
  matchType,
  submitting,
  showDatePicker,
  showTimePicker,
  showEndTimePicker,
  displayDate,
  displayEndTime,
  currentDate,
  currentTime,
  currentEndTime,
  onDateConfirm,
  onTimeConfirm,
  onEndTimeConfirm,
  handleSubmit,
} = useMatchCreate()

const typeOptions = [
  { label: '⚽ 友谊赛', value: 'friendly' },
  { label: '🏆 联赛', value: 'league' },
  { label: '🥇 杯赛', value: 'cup' },
] as const

function goBack() {
  router.back()
}
</script>

<template>
  <div class="create-page">
    <!-- NavBar -->
    <van-nav-bar
      title="发起比赛"
      left-arrow
      :border="false"
      class="custom-navbar"
      @click-left="goBack"
    />

    <div class="create-content">
      <!-- Form -->
      <div class="form-section glass-card">
        <div class="section-label">
          <van-icon name="edit" size="16" color="var(--color-primary)" />
          <span>基本信息</span>
        </div>

        <div class="field-group">
          <label class="field-label">比赛标题</label>
          <van-field
            v-model="title"
            placeholder="给这场比赛取个名字"
            :border="false"
            class="custom-field"
            maxlength="50"
            show-word-limit
          />
        </div>

        <div class="field-group">
          <label class="field-label">开始时间</label>
          <van-field
            :model-value="displayDate"
            placeholder="选择比赛日期和时间"
            :border="false"
            class="custom-field"
            readonly
            is-link
            @click="showDatePicker = true"
          >
            <template #left-icon>
              <van-icon name="calendar-o" class="field-icon" />
            </template>
          </van-field>
        </div>

        <div class="field-group">
          <label class="field-label">结束时间</label>
          <van-field
            :model-value="displayEndTime"
            placeholder="选择比赛结束时间 (选填)"
            :border="false"
            class="custom-field"
            readonly
            is-link
            @click="showEndTimePicker = true"
          >
            <template #left-icon>
              <van-icon name="underway-o" class="field-icon" />
            </template>
          </van-field>
        </div>

        <div class="field-group">
          <label class="field-label">比赛地点</label>
          <van-field
            v-model="location"
            placeholder="输入场地名称或地址"
            :border="false"
            class="custom-field"
          >
            <template #left-icon>
              <van-icon name="location-o" class="field-icon" />
            </template>
          </van-field>
        </div>
      </div>

      <div class="form-section glass-card">
        <div class="section-label">
          <van-icon name="setting-o" size="16" color="var(--color-accent)" />
          <span>比赛设置</span>
        </div>

        <div class="field-group">
          <label class="field-label">最大人数</label>
          <div class="stepper-field">
            <van-stepper
              v-model="maxPlayers"
              :min="2"
              :max="50"
              theme="round"
              button-size="32"
              class="custom-stepper"
            />
            <span class="stepper-hint">{{ maxPlayers }} 人</span>
          </div>
        </div>

        <div class="field-group">
          <label class="field-label">费用（元/人）</label>
          <div class="stepper-field">
            <van-stepper
              v-model="costPerPerson"
              :min="0"
              :max="9999"
              :step="5"
              theme="round"
              button-size="32"
              class="custom-stepper"
            />
            <span class="stepper-hint">
              {{ costPerPerson > 0 ? `¥${costPerPerson}` : '免费' }}
            </span>
          </div>
        </div>
      </div>

      <div class="form-section glass-card">
        <div class="section-label">
          <van-icon name="flag-o" size="16" color="#818CF8" />
          <span>比赛类型</span>
        </div>

        <div class="type-selector">
          <div
            v-for="opt in typeOptions"
            :key="opt.value"
            class="type-option"
            :class="{ active: matchType === opt.value }"
            @click="matchType = opt.value"
          >
            {{ opt.label }}
          </div>
        </div>
      </div>

      <div class="form-section glass-card">
        <div class="section-label">
          <van-icon name="description" size="16" color="#818CF8" />
          <span>补充说明</span>
        </div>

        <div class="field-group">
          <van-field
            v-model="description"
            type="textarea"
            placeholder="比赛规则、注意事项等（选填）"
            :border="false"
            class="custom-field textarea-field"
            rows="4"
            maxlength="500"
            show-word-limit
            autosize
          />
        </div>
      </div>

      <!-- Submit -->
      <van-button
        block
        :loading="submitting"
        loading-text="创建中..."
        class="submit-btn gradient-btn"
        @click="handleSubmit"
      >
        ⚽ 创建比赛
      </van-button>

      <div style="height: 40px"></div>
    </div>

    <!-- Date Picker -->
    <van-popup
      v-model:show="showDatePicker"
      position="bottom"
      round
      class="dark-popup"
    >
      <van-date-picker
        :model-value="currentDate"
        title="选择日期"
        :min-date="new Date()"
        @confirm="onDateConfirm"
        @cancel="showDatePicker = false"
      />
    </van-popup>

    <!-- Time Picker -->
    <van-popup
      v-model:show="showTimePicker"
      position="bottom"
      round
      class="dark-popup"
    >
      <van-time-picker
        :model-value="currentTime"
        title="选择时间"
        @confirm="onTimeConfirm"
        @cancel="showTimePicker = false"
      />
    </van-popup>

    <!-- End Time Picker -->
    <van-popup
      v-model:show="showEndTimePicker"
      position="bottom"
      round
      class="dark-popup"
    >
      <van-time-picker
        :model-value="currentEndTime"
        title="选择结束时间"
        @confirm="onEndTimeConfirm"
        @cancel="showEndTimePicker = false"
      />
    </van-popup>
  </div>
</template>

<style scoped>
.create-page {
  min-height: 100vh;
  background: var(--color-bg);
}

.custom-navbar {
  background: var(--color-bg-card) !important;
}

:deep(.custom-navbar .van-nav-bar__title) {
  color: var(--color-text);
  font-weight: 600;
}

.create-content {
  padding: 16px 20px;
}

/* Form Sections */
.form-section {
  padding: 20px;
  margin-bottom: 16px;
}

.section-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 700;
  color: var(--color-text);
  margin-bottom: 18px;
}

.field-group {
  margin-bottom: 16px;
}

.field-group:last-child {
  margin-bottom: 0;
}

.field-label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-secondary);
  margin-bottom: 8px;
  padding-left: 2px;
}

.custom-field {
  background: var(--color-bg-input) !important;
  border-radius: var(--radius-md) !important;
  overflow: hidden;
}

:deep(.custom-field input),
:deep(.custom-field textarea) {
  color: var(--color-text) !important;
}

:deep(.custom-field .van-field__left-icon) {
  margin-right: 8px;
}

.field-icon {
  color: var(--color-primary) !important;
  font-size: 18px !important;
}

.textarea-field {
  min-height: 100px;
}

/* Stepper */
.stepper-field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  background: var(--color-bg-input);
  border-radius: var(--radius-md);
}

.stepper-hint {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-primary);
}

:deep(.custom-stepper .van-stepper__minus),
:deep(.custom-stepper .van-stepper__plus) {
  background: var(--color-bg-elevated) !important;
  color: var(--color-text) !important;
}

:deep(.custom-stepper .van-stepper__plus) {
  background: var(--color-primary) !important;
  color: #fff !important;
}

:deep(.custom-stepper .van-stepper__input) {
  background: transparent !important;
  color: var(--color-text) !important;
  font-weight: 700;
}

/* Submit */
.submit-btn {
  height: 50px !important;
  font-size: 17px !important;
  letter-spacing: 2px;
  margin-top: 8px;
  box-shadow: 0 4px 16px rgba(16, 185, 129, 0.3);
}

.submit-btn:active {
  transform: scale(0.98);
}

/* Type Selector */
.type-selector {
  display: flex;
  gap: 10px;
}

.type-option {
  flex: 1;
  text-align: center;
  padding: 10px 8px;
  border-radius: var(--radius-md);
  background: var(--color-bg-input);
  color: var(--color-text-secondary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.25s ease;
  border: 1.5px solid transparent;
}

.type-option.active {
  background: rgba(16, 185, 129, 0.1);
  color: var(--color-primary);
  border-color: var(--color-primary);
  box-shadow: 0 2px 8px rgba(16, 185, 129, 0.15);
}

/* Popup */
.dark-popup {
  background: var(--color-bg-card) !important;
}

:deep(.van-picker) {
  background: var(--color-bg-card) !important;
}

:deep(.van-picker__toolbar) {
  background: var(--color-bg-card) !important;
}

:deep(.van-picker-column__item) {
  color: var(--color-text) !important;
}

:deep(.van-picker__confirm) {
  color: var(--color-primary) !important;
}

:deep(.van-picker__cancel) {
  color: var(--color-text-muted) !important;
}
</style>
