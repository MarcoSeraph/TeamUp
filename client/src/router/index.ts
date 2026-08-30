import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/login/LoginPage.vue'),
    meta: { requiresAuth: false, showTabBar: false },
  },
  {
    path: '/register',
    name: 'Register',
    component: () => import('@/views/login/RegisterPage.vue'),
    meta: { requiresAuth: false, showTabBar: false },
  },
  {
    path: '/',
    name: 'Home',
    component: () => import('@/views/home/HomePage.vue'),
    meta: { requiresAuth: true, showTabBar: true },
  },
  {
    path: '/match',
    name: 'MatchList',
    component: () => import('@/views/match/MatchListPage.vue'),
    meta: { requiresAuth: true, showTabBar: true },
  },
  {
    path: '/match/create',
    name: 'MatchCreate',
    component: () => import('@/views/match/MatchCreatePage.vue'),
    meta: { requiresAuth: true, showTabBar: false },
  },
  {
    path: '/match/:id',
    name: 'MatchDetail',
    component: () => import('@/views/match/MatchDetailPage.vue'),
    meta: { requiresAuth: true, showTabBar: false },
  },
  {
    path: '/match/:id/stats',
    name: 'MatchStatsRecord',
    component: () => import('@/views/admin/MatchStatsRecordPage.vue'),
    meta: { requiresAuth: true, showTabBar: false },
  },
  {
    path: '/leaderboard',
    name: 'Leaderboard',
    component: () => import('@/views/stats/LeaderboardPage.vue'),
    meta: { requiresAuth: true, showTabBar: true },
  },
  {
    path: '/admin/players',
    name: 'PlayerManagement',
    component: () => import('@/views/admin/PlayerManagementPage.vue'),
    meta: { requiresAuth: true, showTabBar: false },
  },
  {
    path: '/admin/uniform',
    name: 'UniformStats',
    component: () => import('@/views/admin/UniformStatsPage.vue'),
    meta: { requiresAuth: true, showTabBar: false },
  },
  {
    path: '/profile',
    name: 'Profile',
    component: () => import('@/views/profile/ProfilePage.vue'),
    meta: { requiresAuth: true, showTabBar: true },
  },
  {
    path: '/match/:id/tactical-board',
    name: 'TacticalBoard',
    component: () => import('@/views/lineup/TacticalBoardPage.vue'),
    meta: { requiresAuth: true, showTabBar: false },
  },
  {
    path: '/match/:id/lineup',
    name: 'LineupView',
    component: () => import('@/views/lineup/LineupViewPage.vue'),
    meta: { requiresAuth: true, showTabBar: false },
  },
  {
    path: '/match/:id/lineup/history',
    name: 'LineupHistory',
    component: () => import('@/views/lineup/LineupHistoryPage.vue'),
    meta: { requiresAuth: true, showTabBar: false },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach((to, _from, next) => {
  const token = localStorage.getItem('token')
  const userInfoStr = localStorage.getItem('userInfo')
  let userInfo = null
  if (userInfoStr && userInfoStr !== 'undefined') {
    try {
      userInfo = JSON.parse(userInfoStr)
    } catch (e) {
      console.error('Failed to parse userInfo:', e)
    }
  }

  if (to.meta.requiresAuth && !token) {
    next({ path: '/login', query: { redirect: to.fullPath } })
  } else if ((to.path === '/login' || to.path === '/register') && token) {
    next('/')
  } else if (to.path === '/match/create' && userInfo?.role === 'member') {
    next('/')
  } else {
    next()
  }
})

export default router
