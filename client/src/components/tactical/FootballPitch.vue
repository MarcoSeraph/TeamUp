<template>
  <div class="pitch-wrapper" ref="pitchContainer">
    <svg
      class="pitch-svg"
      viewBox="0 0 100 130"
      preserveAspectRatio="xMidYMid meet"
    >
      <!-- Grass background -->
      <rect x="0" y="0" width="100" height="130" rx="2" fill="var(--pitch-grass, #2d5a27)" />

      <!-- Grass texture stripes (every 10 units) -->
      <rect
        v-for="i in 9"
        :key="'stripe-' + i"
        :x="0"
        :y="15 + i * 10"
        width="100"
        height="5"
        :fill="i % 2 === 0 ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.04)'"
      />

      <!-- Outer boundary -->
      <rect
        x="2" y="15" width="96" height="100"
        fill="none" stroke="rgba(255,255,255,0.6)" stroke-width="0.4"
      />

      <!-- Halfway line -->
      <line x1="2" y1="65" x2="98" y2="65" stroke="rgba(255,255,255,0.5)" stroke-width="0.3" />

      <!-- Centre circle -->
      <circle cx="50" cy="65" r="8" fill="none" stroke="rgba(255,255,255,0.5)" stroke-width="0.3" />

      <!-- Centre spot -->
      <circle cx="50" cy="65" r="0.5" fill="rgba(255,255,255,0.6)" />

      <!-- Top penalty area (opponent's end) -->
      <rect
        x="30" y="15" width="40" height="16"
        fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="0.3"
      />
      <!-- Top goal area -->
      <rect
        x="40" y="15" width="20" height="6"
        fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="0.3"
      />
      <!-- Top penalty spot -->
      <circle cx="50" cy="27" r="0.5" fill="rgba(255,255,255,0.4)" />

      <!-- Bottom penalty area (own end) -->
      <rect
        x="30" y="99" width="40" height="16"
        fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="0.3"
      />
      <!-- Bottom goal area -->
      <rect
        x="40" y="109" width="20" height="6"
        fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="0.3"
      />
      <!-- Bottom penalty spot -->
      <circle cx="50" cy="103" r="0.5" fill="rgba(255,255,255,0.4)" />

      <!-- Corner arcs -->
      <path d="M 2 15 Q 2 17 4 15" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="0.3" />
      <path d="M 98 15 Q 98 17 96 15" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="0.3" />
      <path d="M 2 115 Q 2 113 4 115" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="0.3" />
      <path d="M 98 115 Q 98 113 96 115" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="0.3" />

      <!-- Goal mouths -->
      <line x1="44" y1="15" x2="56" y2="15" stroke="rgba(255,255,255,0.5)" stroke-width="0.5" />
      <line x1="44" y1="115" x2="56" y2="115" stroke="rgba(255,255,255,0.5)" stroke-width="0.5" />
    </svg>

    <!-- Player overlay (absolutely positioned over SVG) -->
    <div
      class="pitch-overlay"
      :style="{ pointerEvents: interactive ? 'auto' : 'none' }"
    >
      <slot name="players" />
      <slot name="slots" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, provide } from 'vue'

defineProps<{
  interactive?: boolean
}>()

const pitchContainer = ref<HTMLElement>()

provide('pitchRef', pitchContainer)
defineExpose({ pitchContainer })
</script>

<style scoped>
.pitch-wrapper {
  position: relative;
  width: 100%;
  max-width: 420px;
  margin: 0 auto;
  aspect-ratio: 100 / 130;
  border-radius: var(--radius-lg, 16px);
  overflow: hidden;
  box-shadow: var(--glass-shadow, 0 8px 32px rgba(0,0,0,0.3));
  background: var(--color-bg, #1A1A2E);
}

.pitch-svg {
  display: block;
  width: 100%;
  height: 100%;
}

.pitch-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  /* Map overlay coordinates to SVG viewBox: 0-100% X, 0-130 Y */
}
</style>
