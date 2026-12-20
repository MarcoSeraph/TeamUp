<script setup lang="ts">
import { watch, onMounted, onUnmounted, nextTick, getCurrentInstance } from 'vue'
import type { LineupPlayerInfo } from '@/types'

/**
 * 球场 + 球员节点 canvas 2d 渲染组件（W1 / Task 5.2–5.3）。
 *
 * 与 H5 版的坐标契约：
 *   数据坐标 posX/posY ∈ 0..100（posY 0 = 对方球门，100 = 本方球门）；
 *   渲染坐标系为 SVG viewBox 0..100 × 0..130（球场本体 y=15..115），
 *   节点渲染位置 = (posX, 15 + posY)，画布缩放系数 s = 画布宽/100
 *   （容器以 padding-bottom:130% 锁定 100:130 宽高比，x/y 等比）。
 *
 * 交互（编辑模式，interactive=true）：
 *   touchstart 命中检测（点到圆心距离）→ touchmove 单指拖拽（内部即时重绘，
 *   落位时 emit update-position）→ touchend 判定 tap（未移动）或拖拽落位；
 *   空置阵型槽位可点选（emit slot-tap）。对齐 H5 现状单指能力，多指不做。
 */

interface SlotLike {
  label: string
  posX: number
  posY: number
}

const props = withDefaults(
  defineProps<{
    players: LineupPlayerInfo[]
    interactive?: boolean
    /** 空置阵型槽位指示器（编辑模式用） */
    slots?: SlotLike[]
    /** 已被占用的槽位 label 集合 */
    assignedLabels?: Set<string>
  }>(),
  { interactive: false, slots: () => [], assignedLabels: () => new Set<string>() }
)

const emit = defineEmits<{
  'update-position': [p: { userId: number; posX: number; posY: number }]
  tap: [userId: number]
  'drag-start': [userId: number]
  'drag-end': [userId: number]
  'slot-tap': [idx: number]
}>()

const canvasId = `pitch-canvas-${Math.random().toString(36).slice(2, 8)}`

let ctx: CanvasRenderingContext2D | null = null
let canvasWidth = 0
let canvasHeight = 0
let scale = 0 // px per viewBox unit
let dpr = 1

// 拖拽期间内部即时位置（避免 Vue 数据链路造成的掉帧）
let draggingUserId: number | null = null
let dragPos: { x: number; y: number } | null = null
let dragMoved = false
let touchStartPos: { x: number; y: number } | null = null

const NODE_R = 11 // 节点半径（viewBox 单位，对应 H5 40px 圆）
const SLOT_R = 10

// Canvas 2D 无法解析 CSS 变量，绘图色统一收拢为具名常量（白名单）
const PITCH_COLORS = {
  turf: '#1E8E3E',
  stripeLight: 'rgba(255,255,255,0.06)',
  stripeDark: 'rgba(0,0,0,0.04)',
  line: 'rgba(255,255,255,0.72)',
  slotStroke: 'rgba(255,255,255,0.55)',
  slotText: 'rgba(255,255,255,0.78)',
  draggableRing: 'rgba(255,255,255,0.72)',
  number: '#FFFFFF',
  namePlate: 'rgba(15,23,42,0.6)',
  nameText: '#FFFFFF',
  playerGradients: {
    gk: ['#F59E0B', '#D97706'],
    def: ['#3B82F6', '#2563EB'],
    mid: ['#22C55E', '#16A34A'],
    fwd: ['#EF4444', '#DC2626'],
    default: ['#64748B', '#475569'],
  } as Record<string, [string, string]>,
}

// ---- 生命周期 ----

onMounted(async () => {
  await nextTick()
  initCanvas()
})

onUnmounted(() => {
  ctx = null
})

let instance: any = null
function initCanvas() {
  if (!instance) {
    instance = getCurrentInstance()
  }
  const query = uni.createSelectorQuery().in(instance?.proxy ?? instance)
  query
    .select(`#${canvasId}`)
    .fields({ node: true, size: true }, (res: any) => {
      if (!res?.node || !res.width) return
      const canvas = res.node
      canvasWidth = res.width
      canvasHeight = res.height
      scale = canvasWidth / 100
      dpr = uni.getSystemInfoSync().pixelRatio || 2
      canvas.width = canvasWidth * dpr
      canvas.height = canvasHeight * dpr
      ctx = canvas.getContext('2d')
      ctx?.scale(dpr, dpr)
      draw()
    })
    .exec()
}

// ---- 绘制 ----

function draw() {
  if (!ctx || !canvasWidth) return
  const c = ctx
  const s = scale
  c.clearRect(0, 0, canvasWidth, canvasHeight)

  // 草皮
  c.fillStyle = PITCH_COLORS.turf
  c.fillRect(0, 0, canvasWidth, canvasHeight)

  // 条纹（y=15+i*10 起，高 5，i=1..9）
  for (let i = 1; i <= 9; i++) {
    c.fillStyle = i % 2 === 0 ? PITCH_COLORS.stripeLight : PITCH_COLORS.stripeDark
    c.fillRect(0, (15 + i * 10) * s, 100 * s, 5 * s)
  }

  c.strokeStyle = PITCH_COLORS.line
  c.lineWidth = 0.4 * s
  // 外边界
  c.strokeRect(2 * s, 15 * s, 96 * s, 100 * s)
  // 中线
  c.lineWidth = 0.3 * s
  line(c, 2, 65, 98, 65, s)
  // 中圈 + 中点
  circleStroke(c, 50, 65, 8, s, PITCH_COLORS.line)
  spot(c, 50, 65, s)
  // 对手端禁区/小禁区/点球点（上）
  c.strokeStyle = PITCH_COLORS.line
  c.strokeRect(30 * s, 15 * s, 40 * s, 16 * s)
  c.strokeStyle = PITCH_COLORS.line
  c.strokeRect(40 * s, 15 * s, 20 * s, 6 * s)
  spot(c, 50, 27, s)
  // 本方端（下）
  c.strokeStyle = PITCH_COLORS.line
  c.strokeRect(30 * s, 99 * s, 40 * s, 16 * s)
  c.strokeStyle = PITCH_COLORS.line
  c.strokeRect(40 * s, 109 * s, 20 * s, 6 * s)
  spot(c, 50, 103, s)
  // 球门
  c.strokeStyle = PITCH_COLORS.line
  c.lineWidth = 0.5 * s
  line(c, 44, 15, 56, 15, s)
  line(c, 44, 115, 56, 115, s)

  // 空置槽位指示器（编辑模式）
  if (props.interactive) {
    props.slots.forEach((slot) => {
      if (props.assignedLabels.has(slot.label)) return
      const cx = slot.posX * s
      const cy = (15 + slot.posY) * s
      c!.setLineDash([2 * s, 1.5 * s])
      c!.strokeStyle = PITCH_COLORS.slotStroke
      c!.lineWidth = 0.4 * s
      c!.beginPath()
      c!.arc(cx, cy, SLOT_R * s, 0, Math.PI * 2)
      c!.stroke()
      c!.setLineDash([])
      c!.fillStyle = PITCH_COLORS.slotText
      c!.font = `600 ${4 * s}px sans-serif`
      c!.textAlign = 'center'
      c!.textBaseline = 'middle'
      c!.fillText(slot.label, cx, cy)
    })
  }

  // 球员节点（后绘制在上层）
  for (const p of props.players) {
    const isDragging = draggingUserId === p.user_id && dragPos
    const px = (isDragging ? dragPos!.x : p.pos_x) * s
    const py = (15 + (isDragging ? dragPos!.y : p.pos_y)) * s
    drawPlayerNode(c!, px, py, p, s, !!isDragging)
  }
}

function drawPlayerNode(
  c: CanvasRenderingContext2D,
  px: number,
  py: number,
  p: LineupPlayerInfo,
  s: number,
  dragging: boolean
) {
  const r = NODE_R * s * (dragging ? 1.15 : 1)
  const group = colorGroup(p.position_label)
  const gradients = PITCH_COLORS.playerGradients
  const [c1, c2] = gradients[group]

  const g = c.createLinearGradient(px - r, py - r, px + r, py + r)
  g.addColorStop(0, c1)
  g.addColorStop(1, c2)
  c.fillStyle = g
  c.beginPath()
  c.arc(px, py, r, 0, Math.PI * 2)
  c.fill()

  if (dragging) {
    c.strokeStyle = PITCH_COLORS.draggableRing
    c.lineWidth = 1 * s
    c.stroke()
  }

  // 号码 + 位置标签
  c.fillStyle = PITCH_COLORS.number
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  if (p.position_label) {
    c.font = `700 ${5 * s}px sans-serif`
    c.fillText(String(p.jersey_number ?? '?'), px, py - 1.6 * s)
    c.font = `600 ${2.8 * s}px sans-serif`
    c.fillText(p.position_label, px, py + 2.4 * s)
  } else {
    c.font = `700 ${5.4 * s}px sans-serif`
    c.fillText(String(p.jersey_number ?? '?'), px, py)
  }

  // 姓名牌（节点下方）
  const name = p.username || p.nickname
  if (name) {
    c.font = `500 ${3.2 * s}px sans-serif`
    const textW = c.measureText(name).width
    const boxW = textW + 2 * s
    const boxH = 4.2 * s
    const boxY = py + r + 0.6 * s
    c.fillStyle = PITCH_COLORS.namePlate
    roundRect(c, px - boxW / 2, boxY, boxW, boxH, 0.8 * s)
    c.fill()
    c.fillStyle = PITCH_COLORS.nameText
    c.fillText(name, px, boxY + boxH / 2)
  }
}

function colorGroup(label?: string | null): string {
  const l = (label || '').toUpperCase()
  if (l === 'GK') return 'gk'
  if (['RB', 'RCB', 'CB', 'LCB', 'LB', 'RWB', 'LWB'].includes(l)) return 'def'
  if (['CDM', 'RCDM', 'LCDM', 'RCM', 'CM', 'LCM', 'RM', 'LM'].includes(l)) return 'mid'
  if (['RW', 'LW', 'RST', 'ST', 'LST', 'CAM'].includes(l)) return 'fwd'
  return 'default'
}

function line(c: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, s: number) {
  c.beginPath()
  c.moveTo(x1 * s, y1 * s)
  c.lineTo(x2 * s, y2 * s)
  c.stroke()
}

function circleStroke(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, s: number, style: string) {
  c.strokeStyle = style
  c.beginPath()
  c.arc(cx * s, cy * s, r * s, 0, Math.PI * 2)
  c.stroke()
}

function spot(c: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  c.fillStyle = PITCH_COLORS.line
  c.beginPath()
  c.arc(cx * s, cy * s, 0.5 * s, 0, Math.PI * 2)
  c.fill()
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.closePath()
}

// ---- 数据变化重绘 ----

watch(
  () => props.players,
  () => {
    if (!draggingUserId) draw()
  },
  { deep: true }
)

watch(
  () => [props.slots, props.assignedLabels],
  () => draw(),
  { deep: true }
)

/** 容器尺寸变化后手动触发重新初始化 + 重绘 */
function redraw() {
  initCanvas()
}

defineExpose({ redraw })

// ---- 触摸交互（Task 5.3） ----

function toViewBox(touch: { x: number; y: number }) {
  return { x: touch.x / scale, y: touch.y / scale }
}

function hitTest(vb: { x: number; y: number }): LineupPlayerInfo | null {
  for (let i = props.players.length - 1; i >= 0; i--) {
    const p = props.players[i]
    const dx = vb.x - p.pos_x
    const dy = vb.y - (15 + p.pos_y)
    if (Math.sqrt(dx * dx + dy * dy) <= NODE_R) return p
  }
  return null
}

function hitSlot(vb: { x: number; y: number }): number {
  for (let i = props.slots.length - 1; i >= 0; i--) {
    const slot = props.slots[i]
    if (props.assignedLabels.has(slot.label)) continue
    const dx = vb.x - slot.posX
    const dy = vb.y - (15 + slot.posY)
    if (Math.sqrt(dx * dx + dy * dy) <= SLOT_R) return i
  }
  return -1
}

function onTouchStart(e: any) {
  if (!props.interactive || !scale) return
  const touch = e.touches?.[0]
  if (!touch) return
  touchStartPos = { x: touch.x, y: touch.y }
  dragMoved = false

  const vb = toViewBox(touch)
  const hit = hitTest(vb)
  if (hit) {
    draggingUserId = hit.user_id
    dragPos = { x: hit.pos_x, y: hit.pos_y }
    emit('drag-start', hit.user_id)
  }
}

function onTouchMove(e: any) {
  if (!props.interactive || !draggingUserId || !touchStartPos) return
  const touch = e.touches?.[0]
  if (!touch) return

  // 判定 tap vs drag（移动超过 6px 视为拖拽）
  const dx = touch.x - touchStartPos.x
  const dy = touch.y - touchStartPos.y
  if (Math.sqrt(dx * dx + dy * dy) > 6) dragMoved = true
  if (!dragMoved) return

  const vb = toViewBox(touch)
  // Clamp to pitch bounds（对齐 H5：x 3..97，y 16..114 → posY 1..99）
  const x = Math.max(3, Math.min(97, vb.x))
  const y = Math.max(16, Math.min(114, vb.y))
  dragPos = { x, y: y - 15 }

  // 内部即时重绘（不等待数据链路，保证跟手）
  draw()
}

function onTouchEnd(_e: any) {
  if (!props.interactive) return

  if (draggingUserId) {
    if (dragMoved && dragPos) {
      emit('update-position', {
        userId: draggingUserId,
        posX: Math.round(dragPos.x * 100) / 100,
        posY: Math.round(dragPos.y * 100) / 100,
      })
      emit('drag-end', draggingUserId)
    } else {
      // 未移动 → tap
      emit('tap', draggingUserId)
      emit('drag-end', draggingUserId)
    }
    draggingUserId = null
    dragPos = null
    touchStartPos = null
    draw()
    return
  }

  // 空槽位点选
  if (touchStartPos && !dragMoved && props.slots.length) {
    const idx = hitSlot(toViewBox(touchStartPos))
    if (idx >= 0) emit('slot-tap', idx)
  }
  touchStartPos = null
}
</script>

<template>
  <view class="pitch-wrapper">
    <view class="pitch-ratio">
      <canvas
        :id="canvasId"
        :canvas-id="canvasId"
        type="2d"
        class="pitch-canvas"
        :disable-scroll="true"
        @touchstart="onTouchStart"
        @touchmove.stop.prevent="onTouchMove"
        @touchend="onTouchEnd"
        @touchcancel="onTouchEnd"
      />
    </view>
  </view>
</template>

<style scoped>
.pitch-wrapper {
  position: relative;
  width: 100%;
  max-width: 840rpx;
  margin: 0 auto;
}

.pitch-ratio {
  position: relative;
  width: 100%;
  height: 0;
  padding-bottom: 130%;
  border-radius: 32rpx;
  overflow: hidden;
  box-shadow: var(--shadow-elevated);
}

.pitch-canvas {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
}
</style>
