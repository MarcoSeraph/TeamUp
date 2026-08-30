<script setup lang="ts">
import { ref } from 'vue'
import PitchBoard from '@/components/tactical/PitchBoard.vue'
import type { LineupPlayerInfo } from '@/types'

/**
 * Task 5.1 canvas spike：真机拖拽手感验证临时页（验证后删除）。
 * 结论记录处：DEVLOG（坐标换算 / 命中检测 / 帧率）。
 */
const players = ref<LineupPlayerInfo[]>([
  { id: 1, lineup_id: 0, user_id: 1, pos_x: 50, pos_y: 90, position_label: 'GK', jersey_number: 1, username: '门将小王', nickname: '小王' },
  { id: 2, lineup_id: 0, user_id: 2, pos_x: 30, pos_y: 70, position_label: 'CB', jersey_number: 4, username: '后卫阿强', nickname: '阿强' },
  { id: 3, lineup_id: 0, user_id: 3, pos_x: 70, pos_y: 70, position_label: 'CB', jersey_number: 5, username: '后卫大刘', nickname: '大刘' },
  { id: 4, lineup_id: 0, user_id: 4, pos_x: 50, pos_y: 45, position_label: 'CM', jersey_number: 8, username: '中场小明', nickname: '小明' },
  { id: 5, lineup_id: 0, user_id: 5, pos_x: 30, pos_y: 15, position_label: 'ST', jersey_number: 9, username: '前锋阿飞', nickname: '阿飞' },
])

const slots = [
  { label: 'GK', posX: 50, posY: 90 },
  { label: 'RCB', posX: 28, posY: 72 },
  { label: 'LCB', posX: 72, posY: 72 },
  { label: 'RM', posX: 8, posY: 45 },
  { label: 'CM', posX: 50, posY: 48 },
]

const assignedLabels = new Set(['GK', 'CB'])

function onMove(p: { userId: number; posX: number; posY: number }) {
  const target = players.value.find((x) => x.user_id === p.userId)
  if (target) {
    target.pos_x = p.posX
    target.pos_y = p.posY
  }
}

function onTap(userId: number) {
  uni.showToast({ title: `tap ${userId}`, icon: 'none' })
}
</script>

<template>
  <view class="spike-page">
    <PitchBoard
      ref="boardRef"
      :players="players"
      :interactive="true"
      :slots="slots"
      :assigned-labels="assignedLabels"
      @update-position="onMove"
      @tap="onTap"
    />
    <view class="tips">
      <text>单指拖拽球员节点验证手感；点空白槽位触发 slot-tap。</text>
    </view>
  </view>
</template>

<style scoped>
.spike-page {
  padding: 24rpx;
  background: var(--color-bg);
  min-height: 100vh;
}

.fps {
  color: var(--color-text-muted);
  font-size: 24rpx;
  margin-bottom: 12rpx;
  text-align: center;
}

.tips {
  margin-top: 24rpx;
  color: var(--color-text-muted);
  font-size: 24rpx;
  line-height: 1.6;
}
</style>
