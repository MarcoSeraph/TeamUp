<template>
  <div
    class="player-circle"
    :class="{
      'is-dragging': isDragging,
      'is-draggable': draggable,
      [`color-${colorGroup}`]: true,
    }"
    :style="circleStyle"
    @pointerdown.prevent="onPointerDown"
    @pointermove.prevent="onPointerMove"
    @pointerup.prevent="onPointerUp"
    @pointercancel.prevent="onPointerUp"
    @pointerleave="onPointerLeave"
    @click.stop="onTap"
  >
    <span class="player-circle__number">{{ displayNumber }}</span>
    <span v-if="positionLabel" class="player-circle__label">{{ positionLabel }}</span>
    <span v-if="showName" class="player-circle__name">{{ username || nickname }}</span>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, inject } from 'vue'

const props = withDefaults(defineProps<{
  userId: number
  jerseyNumber?: number | null
  positionLabel?: string | null
  username?: string
  nickname?: string
  posX: number
  posY: number
  draggable?: boolean
  showName?: boolean
}>(), {
  draggable: false,
  showName: false,
})

const emit = defineEmits<{
  'update-position': [payload: { userId: number; posX: number; posY: number }]
  'drag-start': [userId: number]
  'drag-end': [userId: number]
  tap: [userId: number]
}>()

const pitchRef = inject<any>('pitchRef', null)
const isDragging = ref(false)
const hasMoved = ref(false)

const displayNumber = computed(() => {
  if (props.jerseyNumber) return String(props.jerseyNumber)
  return '?'
})

const colorGroup = computed(() => {
  const label = (props.positionLabel || '').toUpperCase()
  if (label === 'GK') return 'gk'
  if (['RB', 'RCB', 'CB', 'LCB', 'LB', 'RWB', 'LWB'].includes(label)) return 'def'
  if (['CDM', 'RCDM', 'LCDM', 'RCM', 'CM', 'LCM', 'RM', 'LM'].includes(label)) return 'mid'
  if (['RW', 'LW', 'RST', 'ST', 'LST', 'CAM'].includes(label)) return 'fwd'
  return 'default'
})

// Convert DB pos_y (0=field top, 100=field bottom) to CSS top % within the pitch wrapper
// SVG viewBox 0-130, field spans y=15 to y=115
const cssTopPercent = computed(() => ((15 + props.posY) / 130) * 100)

const circleStyle = computed(() => ({
  left: `${props.posX}%`,
  top: `${cssTopPercent.value}%`,
  transform: 'translate(-50%, -50%)',
  cursor: props.draggable ? (isDragging.value ? 'grabbing' : 'grab') : 'default',
}))

// ---- Pointer event handlers ----

function onPointerDown(e: PointerEvent) {
  if (!props.draggable) return
  isDragging.value = true
  hasMoved.value = false
  ;(e.target as HTMLElement)?.setPointerCapture(e.pointerId)
  emit('drag-start', props.userId)
}

function onPointerMove(e: PointerEvent) {
  if (!isDragging.value || !pitchRef?.value) return

  const rect = pitchRef.value.getBoundingClientRect()
  let x = ((e.clientX - rect.left) / rect.width) * 100
  let y = ((e.clientY - rect.top) / rect.height) * 130

  // Clamp to pitch bounds (with small padding inside the boundary)
  y = Math.max(16, Math.min(114, y))
  x = Math.max(3, Math.min(97, x))

  // Convert y from SVG 0-130 coordinate to 0-100 % coordinate
  const posY = ((y - 15) / 100) * 100
  const posX = x

  if (Math.abs(x - props.posX) > 0.3 || Math.abs(posY - props.posY) > 0.3) {
    hasMoved.value = true
  }

  emit('update-position', {
    userId: props.userId,
    posX: Math.round(posX * 100) / 100,
    posY: Math.round(posY * 100) / 100,
  })
}

function onPointerUp(e: PointerEvent) {
  if (!isDragging.value) return
  isDragging.value = false
  ;(e.target as HTMLElement)?.releasePointerCapture(e.pointerId)
  emit('drag-end', props.userId)
}

function onPointerLeave() {
  // Don't stop drag on leave — pointer capture keeps it
}

function onTap() {
  if (!hasMoved.value) {
    emit('tap', props.userId)
  }
}
</script>

<style scoped>
.player-circle {
  position: absolute;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 14px;
  line-height: 1;
  color: #fff;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
  transition: box-shadow 0.15s ease;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
  z-index: 2;
}

.player-circle.is-draggable {
  z-index: 3;
}

.player-circle.is-dragging {
  z-index: 10;
  box-shadow: 0 0 0 4px rgba(255, 255, 255, 0.4), 0 4px 16px rgba(0, 0, 0, 0.5) !important;
  transform: translate(-50%, -50%) scale(1.15) !important;
}

/* Position group colours — using the project's palette */
.player-circle.color-gk {
  background: linear-gradient(135deg, #F59E0B, #D97706);
  box-shadow: 0 2px 8px rgba(245, 158, 11, 0.4);
}

.player-circle.color-def {
  background: linear-gradient(135deg, #3B82F6, #2563EB);
  box-shadow: 0 2px 8px rgba(59, 130, 246, 0.4);
}

.player-circle.color-mid {
  background: linear-gradient(135deg, #10B981, #059669);
  box-shadow: 0 2px 8px rgba(16, 185, 129, 0.4);
}

.player-circle.color-fwd {
  background: linear-gradient(135deg, #EF4444, #DC2626);
  box-shadow: 0 2px 8px rgba(239, 68, 68, 0.4);
}

.player-circle.color-default {
  background: linear-gradient(135deg, #64748B, #475569);
  box-shadow: 0 2px 8px rgba(100, 116, 139, 0.4);
}

.player-circle__number {
  font-size: 15px;
  line-height: 1;
}

.player-circle__label {
  font-size: 9px;
  margin-top: 1px;
  opacity: 0.9;
  text-transform: uppercase;
}

.player-circle__name {
  position: absolute;
  top: calc(100% + 2px);
  left: 50%;
  transform: translateX(-50%);
  font-size: 10px;
  font-weight: 500;
  color: #E2E8F0;
  white-space: nowrap;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.7);
  background: rgba(0, 0, 0, 0.5);
  padding: 1px 6px;
  border-radius: 4px;
}
</style>
