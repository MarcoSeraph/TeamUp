<script setup lang="ts">
import { ref } from 'vue'

withDefaults(
  defineProps<{
    title: string
    variant?: 'light' | 'hero'
  }>(),
  { variant: 'light' },
)

function calcNavbarMetrics() {
  let statusBarHeight = 20
  let navBarHeight = 44

  try {
    const winInfo =
      typeof uni.getWindowInfo === 'function'
        ? uni.getWindowInfo()
        : uni.getSystemInfoSync()
    if (typeof winInfo?.statusBarHeight === 'number' && winInfo.statusBarHeight >= 0) {
      statusBarHeight = winInfo.statusBarHeight
    }
  } catch {
    // fallback to default statusBarHeight
  }

  try {
    if (typeof uni.getMenuButtonBoundingClientRect === 'function') {
      const rect = uni.getMenuButtonBoundingClientRect()
      if (rect && rect.height > 0 && rect.top >= statusBarHeight) {
        navBarHeight = (rect.top - statusBarHeight) * 2 + rect.height
      }
    }
  } catch {
    // fallback to default navBarHeight
  }

  return { statusBarHeight, navBarHeight }
}

const metrics = ref(calcNavbarMetrics())
</script>

<template>
  <view class="custom-navbar" :class="`custom-navbar--${variant}`">
    <view :style="{ height: `${metrics.statusBarHeight}px` }"></view>
    <view class="custom-navbar-content" :style="{ height: `${metrics.navBarHeight}px` }">
      <text class="custom-navbar-title">{{ title }}</text>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.custom-navbar {
  position: sticky;
  top: 0;
  z-index: 100;
  width: 100%;
}

.custom-navbar--light {
  background-color: var(--color-bg-card);
  border-bottom: 1rpx solid var(--color-divider);

  .custom-navbar-title {
    color: var(--color-text);
  }
}

.custom-navbar--hero {
  background: transparent;
  border-bottom: none;

  .custom-navbar-title {
    color: var(--color-text-inverse);
  }
}

.custom-navbar-content {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 180rpx;
  box-sizing: border-box;
}

.custom-navbar-title {
  font-size: 32rpx;
  font-weight: 600;
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
