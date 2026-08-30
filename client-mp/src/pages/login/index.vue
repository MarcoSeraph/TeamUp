<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useUserStore } from '@/stores/user'
import { consumeLoginRedirect } from '@/utils/nav'
import { toast, toastSuccess, showLoading, hideLoading } from '@/utils/feedback'
import { post } from '@/utils/request'
import { STORAGE_KEYS, getString } from '@/utils/storage'

const userStore = useUserStore()

/** loading=静默登录中；unbound=待绑定/注册；pending=等待审批引导 */
const mode = ref<'loading' | 'unbound' | 'pending'>('loading')
/** 静默登录失败且无 bind_ticket 时允许重试 */
const canRetry = ref(false)
const bindTicket = ref('')

const bindForm = ref({ username: '', password: '' })
const newNickname = ref('')
const avatarTempPath = ref('')

let booted = false

onShow(() => {
  if (userStore.isLoggedIn) {
    goAfterLogin()
    return
  }
  if (!booted) {
    booted = true
    silentLogin()
  }
})

function goAfterLogin() {
  if (userStore.userInfo.role === 'pending') {
    mode.value = 'pending'
    return
  }
  if (getString(STORAGE_KEYS.REDIRECT)) {
    consumeLoginRedirect()
  } else {
    uni.switchTab({ url: '/pages/home/index' })
  }
}

async function silentLogin() {
  mode.value = 'loading'
  canRetry.value = false
  try {
    const code = await new Promise<string>((resolve, reject) => {
      uni.login({
        provider: 'weixin',
        success: (r) => (r.code ? resolve(r.code) : reject(new Error('wx.login 无 code'))),
        fail: (e) => reject(new Error(e.errMsg || 'wx.login 失败')),
      })
    })
    const data = await userStore.wxLogin(code)
    if (data.status === 'ok') {
      goAfterLogin()
      return
    }
    bindTicket.value = data.bind_ticket || ''
    mode.value = 'unbound'
  } catch {
    mode.value = 'unbound'
    canRetry.value = true
    toast('微信登录失败，请重试')
  }
}

async function submitBind() {
  if (!bindTicket.value) {
    toast('登录会话已失效，请重试')
    return
  }
  if (!bindForm.value.username.trim() || !bindForm.value.password) {
    toast('请输入账号和密码')
    return
  }
  showLoading('绑定中...')
  try {
    await userStore.wxBind(bindTicket.value, bindForm.value.username.trim(), bindForm.value.password)
    hideLoading()
    toastSuccess('绑定成功')
    goAfterLogin()
  } catch {
    hideLoading()
  }
}

async function submitCreate() {
  if (!bindTicket.value) {
    toast('登录会话已失效，请重试')
    return
  }
  if (!newNickname.value.trim()) {
    toast('请填写昵称')
    return
  }
  showLoading('注册中...')
  try {
    await userStore.wxCreate(bindTicket.value, newNickname.value.trim())
    if (avatarTempPath.value) {
      await uploadAvatarFromTemp(avatarTempPath.value)
    }
    hideLoading()
    goAfterLogin()
  } catch {
    hideLoading()
  }
}

function onChooseAvatar(e: { detail?: { avatarUrl?: string } }) {
  avatarTempPath.value = e?.detail?.avatarUrl || ''
}

/** 头像临时文件 → base64 → 复用现有 /auth/upload-avatar（A4：后端不动） */
function uploadAvatarFromTemp(filePath: string): Promise<void> {
  return new Promise((resolve) => {
    const fsm = uni.getFileSystemManager()
    fsm.readFile({
      filePath,
      encoding: 'base64',
      success: async (res) => {
        const ext = (filePath.split('.').pop() || 'png').toLowerCase()
        const format = ext === 'jpg' ? 'jpeg' : ext
        try {
          const uploadRes = await post<{ avatar_url: string }>('/auth/upload-avatar', {
            image: `data:image/${format};base64,${res.data}`,
          })
          if (uploadRes.data?.avatar_url) {
            userStore.userInfo.avatar_url = uploadRes.data.avatar_url
            userStore.setSession(userStore.token, { ...userStore.userInfo })
          }
        } catch {
          // 头像上传失败不阻断注册流程，可在「我的」页重试
        }
        resolve()
      },
      fail: () => resolve(),
    })
  })
}

function logoutToUnbound() {
  userStore.logout()
  bindTicket.value = ''
  mode.value = 'unbound'
}
</script>

<template>
  <view class="login-page">
    <!-- 静默登录中 -->
    <view v-if="mode === 'loading'" class="center-box">
      <wd-loading />
      <text class="hint">正在登录…</text>
    </view>

    <!-- 待绑定 / 新用户注册 -->
    <view v-else-if="mode === 'unbound'" class="panel">
      <view class="brand">
        <text class="brand-title">TeamUp</text>
        <text class="brand-sub">业余球队管理</text>
      </view>

      <view v-if="canRetry" class="card">
        <text class="card-desc">微信登录失败</text>
        <wd-button block @click="silentLogin">重试登录</wd-button>
      </view>

      <template v-else>
        <!-- 老账号绑定 -->
        <view class="card">
          <text class="card-title">绑定已有账号</text>
          <text class="card-desc">使用队内账号（用户名 + 密码）关联本微信</text>
          <wd-input
            v-model="bindForm.username"
            label="账号"
            placeholder="用户名"
            clearable
            custom-class="field"
          />
          <wd-input
            v-model="bindForm.password"
            label="密码"
            placeholder="密码"
            password
            show-password
            custom-class="field"
          />
          <wd-button block type="primary" custom-class="submit" @click="submitBind">
            绑定并登录
          </wd-button>
        </view>

        <wd-divider>或</wd-divider>

        <!-- 新用户注册（头像昵称填写能力） -->
        <view class="card">
          <text class="card-title">微信新用户</text>
          <text class="card-desc">提交后等待队长/管理员审核</text>
          <view class="profile-row">
            <button class="avatar-btn" open-type="chooseAvatar" @chooseavatar="onChooseAvatar">
              <image v-if="avatarTempPath" class="avatar-img" :src="avatarTempPath" mode="aspectFill" />
              <text v-else class="avatar-placeholder">选头像</text>
            </button>
            <input
              class="nickname-input"
              type="nickname"
              v-model="newNickname"
              placeholder="填写昵称"
              placeholder-class="nickname-ph"
            />
          </view>
          <wd-button block type="primary" custom-class="submit" @click="submitCreate">
            注册新账号
          </wd-button>
        </view>
      </template>
    </view>

    <!-- pending 审批引导 -->
    <view v-else class="center-box">
      <text class="pending-emoji">⏳</text>
      <text class="pending-title">等待审核</text>
      <text class="pending-desc">你的注册已提交，请联系队长或管理员审核通过后即可使用完整功能。</text>
      <view class="pending-actions">
        <wd-button type="primary" @click="goAfterLogin">刷新状态</wd-button>
        <wd-button plain custom-class="logout-btn" @click="logoutToUnbound">退出登录</wd-button>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.login-page {
  min-height: 100vh;
  padding: 48rpx 40rpx;
  box-sizing: border-box;
  background: linear-gradient(180deg, #eef3ff 0%, #f4f6fa 40%);
}

.center-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 70vh;
  gap: 24rpx;
}

.hint {
  color: #8a94a6;
  font-size: 28rpx;
}

.brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin: 40rpx 0 48rpx;
}

.brand-title {
  font-size: 56rpx;
  font-weight: 700;
  color: #2f6bff;
}

.brand-sub {
  margin-top: 8rpx;
  font-size: 26rpx;
  color: #8a94a6;
}

.card {
  background: #ffffff;
  border-radius: 24rpx;
  padding: 36rpx 32rpx;
  box-shadow: 0 8rpx 32rpx rgba(31, 36, 48, 0.06);
  margin-bottom: 32rpx;
}

.card-title {
  display: block;
  font-size: 34rpx;
  font-weight: 600;
  color: #1f2430;
}

.card-desc {
  display: block;
  margin: 12rpx 0 24rpx;
  font-size: 24rpx;
  color: #8a94a6;
  line-height: 1.5;
}

.field {
  margin-bottom: 24rpx;
}

.submit {
  margin-top: 28rpx;
}

.profile-row {
  display: flex;
  align-items: center;
  gap: 24rpx;
  margin-top: 8rpx;
}

.avatar-btn {
  width: 120rpx;
  height: 120rpx;
  padding: 0;
  margin: 0;
  border-radius: 50%;
  background: #eef3ff;
  border: 2rpx dashed #2f6bff;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.avatar-btn::after {
  border: none;
}

.avatar-img {
  width: 100%;
  height: 100%;
}

.avatar-placeholder {
  font-size: 22rpx;
  color: #2f6bff;
}

.nickname-input {
  flex: 1;
  height: 88rpx;
  padding: 0 24rpx;
  background: #f4f6fa;
  border-radius: 16rpx;
  font-size: 28rpx;
}

.nickname-ph {
  color: #b6bdc9;
}

.pending-emoji {
  font-size: 88rpx;
}

.pending-title {
  font-size: 40rpx;
  font-weight: 600;
}

.pending-desc {
  max-width: 520rpx;
  text-align: center;
  font-size: 26rpx;
  color: #8a94a6;
  line-height: 1.6;
}

.pending-actions {
  display: flex;
  gap: 24rpx;
  margin-top: 16rpx;
}

.logout-btn {
  margin-left: 8rpx;
}
</style>
