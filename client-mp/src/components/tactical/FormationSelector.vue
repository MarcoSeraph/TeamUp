<script setup lang="ts">
import { computed } from 'vue'
import { getFormationNames } from '@/views/lineup/data/formationPresets'

/** 阵型选择器（Task 5.3，wot popup 版） */
const props = defineProps<{
  show: boolean
  modelValue: string
  teamSize: number
}>()

const emit = defineEmits<{
  'update:show': [value: boolean]
  'update:modelValue': [value: string]
  'update:teamSize': [value: number]
}>()

const formationNames = computed(() => getFormationNames(props.teamSize))

function selectFormation(name: string) {
  emit('update:modelValue', name)
  emit('update:show', false)
}
</script>

<template>
  <wd-popup
    :model-value="show"
    position="bottom"
    closable
    safe-area-inset-bottom
    custom-class="formation-popup"
    @update:model-value="emit('update:show', $event)"
  >
    <view class="formation-selector">
      <text class="formation-selector__title">选择阵型</text>

      <!-- Team size toggle -->
      <view class="formation-selector__size">
        <wd-button
          :type="teamSize === 8 ? 'primary' : 'default'"
          size="small"
          round
          @click="emit('update:teamSize', 8)"
        >
          8 人制
        </wd-button>
        <wd-button
          :type="teamSize === 11 ? 'primary' : 'default'"
          size="small"
          round
          @click="emit('update:teamSize', 11)"
        >
          11 人制
        </wd-button>
      </view>

      <!-- Formation grid -->
      <view class="formation-selector__grid">
        <view
          v-for="name in formationNames"
          :key="name"
          class="formation-btn"
          :class="{ 'formation-btn--active': modelValue === name }"
          @click="selectFormation(name)"
        >
          <text class="formation-btn__name">{{ name }}</text>
          <view class="formation-btn__icon">
            <view
              v-for="i in parseInt(name.split('-')[0])"
              :key="'def-' + i"
              class="dot dot--def"
            />
            <view class="dot-spacer" />
            <view
              v-for="i in parseInt(name.split('-')[1])"
              :key="'mid-' + i"
              class="dot dot--mid"
            />
            <view class="dot-spacer" />
            <view
              v-for="i in parseInt(name.split('-')[2] || '0')"
              :key="'fwd-' + i"
              class="dot dot--fwd"
            />
          </view>
        </view>
      </view>
    </view>
  </wd-popup>
</template>

<style scoped>
.formation-selector {
  padding: 20px 16px 32px;
}

.formation-selector__title {
  text-align: center;
  font-size: 16px;
  font-weight: 600;
  color: var(--color-text);
  margin-bottom: 16px;
  display: block;
}

.formation-selector__size {
  display: flex;
  gap: 12px;
  justify-content: center;
  margin-bottom: 20px;
}

.formation-selector__grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.formation-btn {
  width: calc((100% - 20px) / 3);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 8px;
  background: var(--color-bg-subtle);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  color: var(--color-text-secondary);
}

.formation-btn--active {
  background: var(--color-primary-soft);
  border-color: var(--color-primary);
  color: var(--color-primary);
}

.formation-btn:active {
  transform: scale(0.95);
}

.formation-btn__name {
  font-size: 14px;
  font-weight: 600;
}

.formation-btn__icon {
  display: flex;
  align-items: center;
  gap: 1px;
}

.dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
}

.dot--def {
  background: var(--color-info);
}

.dot--mid {
  background: var(--color-primary);
}

.dot--fwd {
  background: var(--color-danger);
}

.dot-spacer {
  width: 3px;
}
</style>

<style lang="scss">
.formation-popup {
  background: var(--color-bg-card);
  border-top-left-radius: var(--radius-xl);
  border-top-right-radius: var(--radius-xl);
  max-height: 75vh;
}
</style>
