<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSSE } from '@/composables/useSSE'

const route = useRoute()
const router = useRouter()

// Initialize SSE for real-time lineup notifications
const { connect: connectSSE } = useSSE()
onMounted(() => {
  const token = localStorage.getItem('token')
  if (token) {
    connectSSE()
  }
})

const activeTab = ref(0)

const showTabBar = computed(() => {
  return route.meta.showTabBar === true
})

const tabRoutes = ['/', '/match', '/leaderboard', '/profile']

watch(
  () => route.path,
  (path) => {
    const idx = tabRoutes.indexOf(path)
    if (idx !== -1) {
      activeTab.value = idx
    }
  },
  { immediate: true }
)

function onTabChange(index: number | string) {
  const i = typeof index === 'string' ? parseInt(index) : index
  const target = tabRoutes[i]
  if (route.path !== target) {
    router.push(target)
  }
}
</script>

<template>
  <div class="app-container">
    <router-view v-slot="{ Component }">
      <transition name="fade" mode="out-in">
        <component :is="Component" />
      </transition>
    </router-view>

    <transition name="slide-up">
      <van-tabbar
        v-if="showTabBar"
        v-model="activeTab"
        :fixed="true"
        :border="false"
        :safe-area-inset-bottom="true"
        active-color="var(--color-primary)"
        inactive-color="var(--color-text-muted)"
        @change="onTabChange"
        class="app-tabbar"
      >
        <van-tabbar-item icon="home-o">首页</van-tabbar-item>
        <van-tabbar-item icon="flag-o">比赛</van-tabbar-item>
        <van-tabbar-item icon="award-o">荣誉</van-tabbar-item>
        <van-tabbar-item icon="user-o">我的</van-tabbar-item>
      </van-tabbar>
    </transition>
  </div>
</template>

<style scoped>
.app-container {
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--color-bg);
}

.app-tabbar {
  background: var(--color-bg-card) !important;
  border-top: 1px solid var(--glass-border) !important;
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
}

:deep(.van-tabbar-item__icon) {
  font-size: 22px;
  margin-bottom: 2px;
}

:deep(.van-tabbar-item__text) {
  font-size: 11px;
  font-weight: 500;
}

:deep(.van-tabbar-item--active .van-tabbar-item__icon) {
  animation: pulse-glow 2s infinite;
  border-radius: 50%;
}
</style>
