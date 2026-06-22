<template>
  <van-popup
    :show="show"
    position="bottom"
    round
    :style="{ background: 'var(--color-bg-card, #16213E)', maxHeight: '60vh' }"
    @update:show="$emit('update:show', $event)"
  >
    <div class="formation-selector">
      <h3 class="formation-selector__title">选择阵型</h3>

      <!-- Team size toggle -->
      <div class="formation-selector__size">
        <van-button
          :type="teamSize === 8 ? 'primary' : 'default'"
          size="small"
          round
          @click="$emit('update:teamSize', 8)"
        >
          8 人制
        </van-button>
        <van-button
          :type="teamSize === 11 ? 'primary' : 'default'"
          size="small"
          round
          @click="$emit('update:teamSize', 11)"
        >
          11 人制
        </van-button>
      </div>

      <!-- Formation grid -->
      <div class="formation-selector__grid">
        <button
          v-for="name in formationNames"
          :key="name"
          class="formation-btn"
          :class="{ 'formation-btn--active': modelValue === name }"
          @click="selectFormation(name)"
        >
          <span class="formation-btn__name">{{ name }}</span>
          <span class="formation-btn__icon">
            <span
              v-for="i in parseInt(name.split('-')[0])"
              :key="'def-' + i"
              class="dot dot--def"
            />
            <span class="dot-spacer" />
            <span
              v-for="i in parseInt(name.split('-')[1])"
              :key="'mid-' + i"
              class="dot dot--mid"
            />
            <span class="dot-spacer" />
            <span
              v-for="i in parseInt(name.split('-')[2] || '0')"
              :key="'fwd-' + i"
              class="dot dot--fwd"
            />
          </span>
        </button>
      </div>
    </div>
  </van-popup>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { getFormationNames } from '@/views/lineup/data/formationPresets'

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

<style scoped>
.formation-selector {
  padding: 20px 16px 32px;
}

.formation-selector__title {
  text-align: center;
  font-size: 16px;
  font-weight: 600;
  color: var(--color-text, #E2E8F0);
  margin: 0 0 16px;
}

.formation-selector__size {
  display: flex;
  gap: 12px;
  justify-content: center;
  margin-bottom: 20px;
}

.formation-selector__grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.formation-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 8px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: var(--radius-md, 12px);
  color: var(--color-text-secondary, #94A3B8);
  cursor: pointer;
  transition: all 0.2s ease;
}

.formation-btn--active {
  background: rgba(16, 185, 129, 0.15);
  border-color: var(--color-primary, #10B981);
  color: var(--color-primary, #10B981);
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

.dot--def { background: #3B82F6; }
.dot--mid { background: #10B981; }
.dot--fwd { background: #EF4444; }
.dot-spacer { width: 3px; }
</style>
