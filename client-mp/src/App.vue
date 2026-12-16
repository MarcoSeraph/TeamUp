<script setup lang="ts">
import { onLaunch, onShow, onHide } from '@dcloudio/uni-app'
import { STORAGE_KEYS, getString } from '@/utils/storage'
import { AUTH_EXPIRED_EVENT } from '@/utils/request'
import { useUserStore } from '@/stores/user'
import { useWS } from '@/composables/useWS'

const userStore = useUserStore()
const { connect: wsConnect, disconnect: wsDisconnect } = useWS()

onLaunch(() => {
  // 请求层 401 只清了 storage，这里同步重置 Pinia 内存态。
  // 否则登录页 onShow 会读到残留 token 判定为「已登录」，卡在 pending 无法自愈。
  uni.$on(AUTH_EXPIRED_EVENT, () => {
    userStore.logout()
    wsDisconnect()
  })

  // 无本地会话时进入登录页完成 wx.login 静默流程（Task 2.3）；
  // 有 token 时各页守卫负责放行/拦截，401 由请求层统一清态跳转。
  if (!getString(STORAGE_KEYS.TOKEN)) {
    uni.reLaunch({ url: '/pages/login/index' })
  }
})
onShow(() => {
  // 前台回切时重连实时通知（Task 4.2）
  if (getString(STORAGE_KEYS.TOKEN)) {
    wsConnect()
  }
})
onHide(() => {
  // 后台断连，省流量省电
  wsDisconnect()
})
</script>

<style lang="scss">
/* 全局主题变量与工具类（平移自 client/src/styles/） */
@import '@/styles/global.scss';
</style>
