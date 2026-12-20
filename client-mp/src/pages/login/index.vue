<script setup lang="ts">
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useUserStore } from '@/stores/user'
import { useBranchStore } from '@/stores/branch'
import { consumeLoginRedirect } from '@/utils/nav'
import { toast, toastSuccess, showLoading, hideLoading } from '@/utils/feedback'
import { post } from '@/utils/request'
import { STORAGE_KEYS, getString } from '@/utils/storage'
import { validateUsername } from '@/utils/username'

const userStore = useUserStore()
const branchStore = useBranchStore()

/** loading=静默登录中；unbound=待绑定/注册；pending=等待审批引导 */
const mode = ref<'loading' | 'unbound' | 'pending'>('loading')
/** 静默登录失败且无 bind_ticket 时允许重试 */
const canRetry = ref(false)
const bindTicket = ref('')

/** 未绑定状态下的子视图：register=新队员快捷入队（默认核心），bind=关联已有账号（次级切换） */
const authSubView = ref<'register' | 'bind'>('register')

const bindForm = ref({ username: '', password: '' })
const newNickname = ref('')
/** 队内用户名，选填；留空由后端生成 player_000123 形式的短号 */
const newUsername = ref('')
const avatarTempPath = ref('')
const selectedBranchIndex = ref(0)

/** 审核状态刷新中（pending 页） */
const refreshing = ref(false)

/** 审核状态自动复核的节流间隔（ms）：onShow 触发频繁，避免每次都打接口 */
const PROFILE_REFRESH_INTERVAL = 30_000

/** 本页实例内是否已跑过静默登录，防止 onShow 重复触发 wx.login */
let booted = false
/** 上一次 onShow 时是否处于已登录态，用于识别「会话由有变无」 */
let wasLoggedIn = false
/** 上次自动复核审核状态的时间戳 */
let lastProfileFetchAt = 0
/**
 * 当前是否处于「切换其他账号」意图。
 * 该微信的 openid 已绑在旧账号上时，普通静默登录只会把用户登回旧账号，
 * 因此切号需要让服务端即使 openid 已绑定也下发 bind_ticket（换号票据）。
 */
let switchIntent = false

onShow(() => {
  branchStore.fetchBranches()
  // 与 storage 对齐：外部清缓存 / 请求层 401 清态后，能立刻感知并纠正内存态
  userStore.hydrateFromStorage()

  if (userStore.isLoggedIn) {
    wasLoggedIn = true
    resolveEntry()
    return
  }

  // 会话由「有」变「无」（清缓存、401 登出、进程重启）：解除一次性锁，重新拉服务端真值
  if (wasLoggedIn) {
    wasLoggedIn = false
    booted = false
  }

  if (!booted) {
    booted = true
    silentLogin()
  }
})

function onBranchChange(e: any) {
  selectedBranchIndex.value = Number(e.detail.value)
}

function switchSubView(view: 'register' | 'bind') {
  authSubView.value = view
}

/**
 * 决定进入哪个视图。
 * pending 与否是**服务端真值**，这里先复核再渲染，避免用内存里的旧快照下结论
 * （清缓存后 store 可能仍残留 role=pending，直接信任就会一直卡在等待审核页）。
 */
async function resolveEntry() {
  if (userStore.userInfo.role === 'pending') {
    await refreshProfileThrottled()
  }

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

/** 节流复核审核状态；失败静默，由页面上的「刷新审核状态」按钮兜底 */
async function refreshProfileThrottled() {
  const now = Date.now()
  if (now - lastProfileFetchAt < PROFILE_REFRESH_INTERVAL) return
  lastProfileFetchAt = now
  try {
    await userStore.fetchProfile()
  } catch {
    // 401 已由请求层统一跳转，其余失败保持当前视图不打断用户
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
    const data = await userStore.wxLogin(code, { switchAccount: switchIntent })
    if (data.status === 'ok') {
      await resolveEntry()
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

/** 重试按钮：保持当前意图（普通静默登录 / 切换账号），不能把点击事件当成参数传下去 */
function retrySilentLogin() {
  silentLogin()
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
    const wasSwitching = switchIntent
    switchIntent = false
    toastSuccess(wasSwitching ? '账号已切换' : '绑定成功')
    await resolveEntry()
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
  // 用户名选填：填了才校验，留空交给后端自动生成短号
  const checked = validateUsername(newUsername.value)
  if (checked.provided && !checked.ok) {
    toast(checked.message || '用户名格式不正确')
    return
  }
  const selectedBranch = branchStore.branchList[selectedBranchIndex.value] || branchStore.branchList[0]
  const branchId = selectedBranch ? selectedBranch.id : 1

  showLoading('提交申请中...')
  try {
    await userStore.wxCreate(bindTicket.value, newNickname.value.trim(), undefined, branchId, checked.value)
    branchStore.setCurrentBranch(branchId)
    if (avatarTempPath.value) {
      await uploadAvatarFromTemp(avatarTempPath.value)
    }
    hideLoading()
    await resolveEntry()
  } catch {
    hideLoading()
  }
}

function onChooseAvatar(e: { detail?: { avatarUrl?: string } }) {
  avatarTempPath.value = e?.detail?.avatarUrl || ''
}

/** 头像临时文件 → base64 → 复用现有 /auth/upload-avatar */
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
  // 用户主动切换账号：本页实例内不再自动静默登录，否则会用同一个 openid
  // 立刻登录回来，切号变得无意义。
  wasLoggedIn = false
  booted = true
  bindTicket.value = ''
  // 切号意图 + 重新静默登录：让服务端即便 openid 已绑定也下发换号票据。
  // 少了这一步，「切换其他账号」会停在一个 bindTicket 为空的表单上，
  // 点任何提交按钮都只会得到「登录会话已失效」。
  switchIntent = true
  authSubView.value = 'bind'
  mode.value = 'loading'
  silentLogin()
}

/** 主动拉取最新角色，审核通过则自动进入应用 */
async function refreshStatus() {
  if (refreshing.value) return
  refreshing.value = true
  try {
    lastProfileFetchAt = Date.now()
    await userStore.fetchProfile()
    if (userStore.userInfo.role !== 'pending') {
      toastSuccess('审核已通过，欢迎加入球队！')
      await resolveEntry()
    } else {
      toast('队长还在审核中，请耐心等待')
    }
  } catch {
    // 401 时请求层已跳转登录页，这里不再叠加一条误导性的失败提示
    if (userStore.isLoggedIn) toast('刷新失败，请稍后重试')
  } finally {
    refreshing.value = false
  }
}
</script>

<template>
  <view class="login-page">
    <!-- 静默登录中 -->
    <view v-if="mode === 'loading'" class="center-box">
      <wd-loading />
      <text class="hint">正在连接球队中…</text>
    </view>

    <!-- 待绑定 / 新用户注册 -->
    <view v-else-if="mode === 'unbound'" class="panel">
      <!-- 品牌区域 -->
      <view class="brand">
        <view class="brand-badge">
          <text class="brand-icon">⚽</text>
        </view>
        <text class="brand-title">TeamUp</text>
        <text class="brand-sub">业余球队一站式管理平台</text>
      </view>

      <!-- 微信登录异常重试卡片 -->
      <view v-if="canRetry" class="card retry-card">
        <text class="retry-emoji">⚠️</text>
        <text class="card-title">登录未完成</text>
        <text class="card-desc">未能获取微信授权状态，请检查网络后重试</text>
        <wd-button block type="primary" class="gradient-btn" custom-class="submit-btn" @click="retrySilentLogin">
          重试微信登录
        </wd-button>
      </view>

      <template v-else>
        <!-- 主交互卡片 -->
        <view class="card main-card">
          <!-- 1. 新队员快捷入队视图 (默认核心视图) -->
          <view v-if="authSubView === 'register'" class="view-pane fade-in">
            <view class="card-header">
              <text class="card-title">新队员入队</text>
              <text class="card-desc">完善球员资料，快速申请加入球队</text>
            </view>

            <!-- 球员头像设置 -->
            <view class="avatar-section">
              <button class="avatar-btn" open-type="chooseAvatar" @chooseavatar="onChooseAvatar">
                <image v-if="avatarTempPath" class="avatar-img" :src="avatarTempPath" mode="aspectFill" />
                <view v-else class="avatar-placeholder">
                  <text class="avatar-default-icon">👤</text>
                </view>
                <view class="avatar-badge">
                  <text class="avatar-badge-icon">📷</text>
                </view>
              </button>
              <text class="avatar-tip">点击设置队内头像</text>
            </view>

            <!-- 常驻分舵设置 -->
            <view class="form-group">
              <text class="form-label">常驻分舵</text>
              <picker
                mode="selector"
                :range="branchStore.branchList"
                range-key="name"
                :value="selectedBranchIndex"
                @change="onBranchChange"
              >
                <view class="input-container branch-picker-trigger">
                  <text class="branch-icon">📍</text>
                  <text class="branch-name">
                    {{ branchStore.branchList[selectedBranchIndex]?.name || '选择所属分舵' }}
                  </text>
                  <text class="branch-arrow">▾</text>
                </view>
              </picker>
            </view>

            <!-- 球员昵称设置 -->
            <view class="form-group">
              <text class="form-label">球员昵称</text>
              <view class="input-container">
                <input
                  class="nickname-input"
                  type="nickname"
                  v-model="newNickname"
                  placeholder="请输入或一键填入微信昵称"
                  placeholder-class="input-placeholder"
                />
              </view>
            </view>

            <!-- 队内用户名（选填） -->
            <view class="form-group">
              <text class="form-label">用户名（选填）</text>
              <view class="input-container">
                <input
                  class="nickname-input"
                  type="text"
                  v-model="newUsername"
                  :maxlength="20"
                  placeholder="留空将自动生成"
                  placeholder-class="input-placeholder"
                />
              </view>
              <text class="field-hint">队内展示用，后续也可在「我的」页修改</text>
            </view>

            <!-- 提交按钮 -->
            <wd-button block type="primary" size="large" class="gradient-btn" custom-class="submit-btn" @click="submitCreate">
              申请加入球队
            </wd-button>

            <!-- 审核说明提示 -->
            <view class="audit-notice">
              <text class="notice-icon">ℹ️</text>
              <text class="notice-text">提交后由队长或管理员审核通过即可参与比赛</text>
            </view>
          </view>

          <!-- 2. 老队员已有账号绑定视图 (次级切换视图) -->
          <view v-else class="view-pane fade-in">
            <view class="card-header">
              <text class="card-title">关联已有账号</text>
              <text class="card-desc">输入队内已分配的账号密码关联此微信</text>
            </view>

            <view class="form-group">
              <wd-input
                v-model="bindForm.username"
                label="账号"
                placeholder="请输入队内用户名"
                clearable
                custom-class="field-input"
              />
              <wd-input
                v-model="bindForm.password"
                label="密码"
                placeholder="请输入密码"
                password
                show-password
                custom-class="field-input"
              />
            </view>

            <wd-button block type="primary" size="large" class="gradient-btn" custom-class="submit-btn" @click="submitBind">
              立即绑定并登录
            </wd-button>
          </view>
        </view>

        <!-- 底部次级入口：轻量文字切换链接 -->
        <view class="footer-switch">
          <template v-if="authSubView === 'register'">
            <text class="footer-hint">已有队内账号？</text>
            <text class="footer-link" @click="switchSubView('bind')">点此绑定</text>
          </template>
          <template v-else>
            <text class="footer-hint">新队员加入？</text>
            <text class="footer-link" @click="switchSubView('register')">返回微信快捷入队</text>
          </template>
        </view>
      </template>
    </view>

    <!-- pending 审批引导 -->
    <view v-else class="center-box pending-box">
      <view class="card pending-card">
        <view class="pending-status-pill">申请已提交</view>

        <!-- 状态行：图标 + 标题同一行居中；说明文字另起一行，整行居中显示 -->
        <view class="pending-head">
          <view class="pending-head-badge">
            <view class="head-badge-halo"></view>
            <view class="head-badge-core">
              <text class="head-badge-icon">⏳</text>
            </view>
          </view>
          <text class="pending-title">等待审核中</text>
        </view>
        <text class="pending-desc">入队申请已成功提交，审核通过后即可使用全部功能</text>

        <!-- 审核进度 -->
        <view class="pending-steps">
          <view class="step step-done">
            <view class="step-dot"><text class="step-check">✓</text></view>
            <text class="step-label">提交申请</text>
          </view>
          <view class="step-line step-line-active"></view>
          <view class="step step-active">
            <view class="step-dot step-dot-pulse"></view>
            <text class="step-label step-label-active">管理员审核</text>
          </view>
          <view class="step-line"></view>
          <view class="step">
            <view class="step-dot step-dot-todo"></view>
            <text class="step-label">审核通过</text>
          </view>
        </view>

        <!-- 联系提示 -->
        <view class="pending-tip">
          <text class="tip-icon">💬</text>
          <text class="tip-text">长时间未通过？可联系队长或管理员帮忙审核</text>
        </view>

        <wd-button
          block
          type="primary"
          size="large"
          class="gradient-btn"
          custom-class="pending-refresh-btn"
          :loading="refreshing"
          @click="refreshStatus"
        >
          刷新审核状态
        </wd-button>
        <text class="pending-switch" @click="logoutToUnbound">切换其他账号</text>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.login-page {
  min-height: 100vh;
  padding: 40rpx 40rpx calc(48rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
  background: var(--color-bg);
  display: flex;
  flex-direction: column;
  justify-content: center;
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
  color: var(--color-text-muted);
  font-size: 28rpx;
}

/* 品牌区域 */
.brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 36rpx;
  padding: 44rpx 32rpx;
  border-radius: var(--radius-lg);
  background: var(--gradient-hero);
  box-shadow: var(--shadow-primary);
}

.brand-badge {
  width: 108rpx;
  height: 108rpx;
  border-radius: 32rpx;
  background: var(--color-bg-card);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: var(--shadow-card);
  margin-bottom: 20rpx;
}

.brand-icon {
  font-size: 52rpx;
  line-height: 1;
}

.brand-title {
  font-size: 48rpx;
  font-weight: 800;
  color: var(--color-text-inverse);
  letter-spacing: 1rpx;
}

.brand-sub {
  margin-top: 8rpx;
  font-size: 24rpx;
  color: var(--color-text-inverse-secondary);
  letter-spacing: 0.5rpx;
}

/* 卡片 */
.card {
  background: var(--color-bg-card);
  border: 1rpx solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: 44rpx 36rpx;
  box-shadow: var(--shadow-card);
}

.card-header {
  text-align: center;
  margin-bottom: 36rpx;
}

.card-title {
  display: block;
  font-size: 36rpx;
  font-weight: 700;
  color: var(--color-text);
}

.card-desc {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: var(--color-text-secondary);
}

/* 视图平滑过渡 */
.view-pane {
  display: flex;
  flex-direction: column;
}

.fade-in {
  animation: fadeIn 0.22s ease-out;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(8rpx);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* 头像区域 */
.avatar-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 36rpx;
}

.avatar-btn {
  position: relative;
  width: 156rpx;
  height: 156rpx;
  padding: 0;
  margin: 0;
  border-radius: 50%;
  background: var(--color-bg-input);
  border: 4rpx solid var(--color-bg-card);
  box-shadow: var(--shadow-card);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: visible;
}

.avatar-btn::after {
  border: none;
}

.avatar-img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
}

.avatar-placeholder {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--color-bg-elevated);
}

.avatar-default-icon {
  font-size: 64rpx;
  color: var(--color-text-muted);
}

.avatar-badge {
  position: absolute;
  right: -2rpx;
  bottom: -2rpx;
  width: 46rpx;
  height: 46rpx;
  border-radius: 50%;
  background: var(--gradient-primary);
  border: 3rpx solid var(--color-bg-card);
  box-shadow: var(--shadow-card);
  display: flex;
  align-items: center;
  justify-content: center;
}

.avatar-badge-icon {
  font-size: 22rpx;
  line-height: 1;
}

.avatar-tip {
  margin-top: 14rpx;
  font-size: 22rpx;
  color: var(--color-primary);
  font-weight: 500;
}

/* 表单元素 */
.form-group {
  margin-bottom: 32rpx;
}

.form-label {
  display: block;
  font-size: 24rpx;
  font-weight: 600;
  color: var(--color-text-secondary);
  margin-bottom: 12rpx;
  padding-left: 4rpx;
}

.field-hint {
  display: block;
  margin-top: 10rpx;
  padding-left: 4rpx;
  font-size: 22rpx;
  color: var(--color-text-muted);
}

.input-container {
  height: 88rpx;
  padding: 0 24rpx;
  background: var(--color-bg-input);
  border-radius: 16rpx;
  border: 1rpx solid var(--color-border);
  display: flex;
  align-items: center;
  box-sizing: border-box;
}

.input-container:focus-within {
  background: var(--color-bg-card);
  border-color: var(--color-primary);
}

.nickname-input {
  width: 100%;
  height: 100%;
  font-size: 28rpx;
  color: var(--color-text);
}

.input-placeholder {
  color: var(--color-text-muted);
  font-size: 26rpx;
}

:deep(.branch-picker-trigger) {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.branch-icon {
  font-size: 28rpx;
  margin-right: 12rpx;
}

.branch-name {
  flex: 1;
  font-size: 28rpx;
  color: var(--color-text);
  font-weight: 500;
}

.branch-arrow {
  font-size: 28rpx;
  color: var(--color-text-muted);
}

.field-input {
  margin-bottom: 16rpx;
}

:deep(.submit-btn) {
  margin-top: 8rpx;
  border-radius: var(--radius-sm);
  font-size: 30rpx;
  font-weight: 600;
}

/* 审核提示条 */
.audit-notice {
  display: flex;
  align-items: center;
  gap: 10rpx;
  margin-top: 24rpx;
  padding: 16rpx 20rpx;
  background: var(--color-info-soft);
  border-radius: 12rpx;
  border-left: 6rpx solid var(--color-info);
}

.notice-icon {
  font-size: 24rpx;
}

.notice-text {
  font-size: 22rpx;
  color: var(--color-text-secondary);
  line-height: 1.4;
}

/* 底部次级入口 */
.footer-switch {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  margin-top: 40rpx;
  font-size: 26rpx;
}

.footer-hint {
  color: var(--color-text-secondary);
}

.footer-link {
  color: var(--color-primary);
  font-weight: 600;
  padding: 8rpx 12rpx;
}

.footer-link:active {
  opacity: 0.7;
}

/* 错误与重试 */
.retry-card {
  text-align: center;
  padding: 48rpx 36rpx;
}

.retry-emoji {
  font-size: 64rpx;
  margin-bottom: 16rpx;
}

/* Pending 审核状态 */
.pending-card {
  text-align: center;
  padding: 56rpx 40rpx 44rpx;
  width: 100%;
  box-sizing: border-box;
}

/* 状态行：图标 + 标题同一行居中（说明文字已独立成行，不参与这里的主轴排列） */
.pending-head {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 24rpx;
}

/* 图标必须包一层定宽定高容器：emoji 有独立字形基线，直接作为 flex 子项很难垂直居中 */
.pending-head-badge {
  position: relative;
  flex: 0 0 auto;
  /* 与 36rpx 的主标题比例协调即可，不必再迁就说明文字的行宽 */
  width: 76rpx;
  height: 76rpx;
}

.head-badge-halo {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: var(--color-primary-soft);
  animation: haloBreath 2.2s ease-out infinite;
}

@keyframes haloBreath {
  0% {
    transform: scale(0.82);
    opacity: 0.7;
  }
  100% {
    transform: scale(1.55);
    opacity: 0;
  }
}

.head-badge-core {
  position: absolute;
  inset: 11rpx;
  border-radius: 50%;
  background: var(--gradient-primary);
  box-shadow: var(--shadow-primary);
  display: flex;
  align-items: center;
  justify-content: center;
}

.head-badge-icon {
  font-size: 34rpx;
  line-height: 1;
}

/* 状态胶囊 */
.pending-status-pill {
  display: inline-block;
  padding: 6rpx 24rpx;
  margin-bottom: 16rpx;
  font-size: 22rpx;
  font-weight: 600;
  color: var(--color-primary);
  background: var(--color-primary-soft);
  border-radius: 999rpx;
}

/* 主标题不压缩、不换行，保证「等待审核中」始终完整显示 */
.pending-title {
  flex: 0 0 auto;
  font-size: 36rpx;
  font-weight: 800;
  color: var(--color-text);
  letter-spacing: 1rpx;
  white-space: nowrap;
  line-height: 1.3;
}

/*
 * 说明文字独立成行：整行显示、不限行数，长文案自然换行而不是被截断。
 * max-width 用来约束行长，避免大屏/平板下文字拉成一整条影响可读性。
 */
.pending-desc {
  display: block;
  margin: 18rpx auto 0;
  max-width: 520rpx;
  font-size: 25rpx;
  color: var(--color-text-secondary);
  line-height: 1.6;
}

/* 审核进度条 */
.pending-steps {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  margin: 40rpx 0 36rpx;
}

.step {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12rpx;
  width: 132rpx;
}

.step-dot {
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.step-done .step-dot {
  background: var(--color-primary);
}

.step-check {
  color: var(--color-text-inverse);
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1;
}

.step-dot-pulse {
  background: var(--color-bg-card);
  border: 5rpx solid var(--color-primary);
  position: relative;
}

.step-dot-pulse::after {
  content: '';
  position: absolute;
  inset: -5rpx;
  border-radius: 50%;
  border: 3rpx solid var(--color-primary-soft);
  animation: haloBreath 1.6s ease-out infinite;
}

.step-dot-todo {
  background: var(--color-bg-subtle);
  border: 3rpx dashed var(--color-border);
}

.step-label {
  font-size: 22rpx;
  color: var(--color-text-muted);
  white-space: nowrap;
}

.step-label-active {
  color: var(--color-primary);
  font-weight: 600;
}

.step-line {
  flex: 1;
  max-width: 72rpx;
  height: 4rpx;
  border-radius: 4rpx;
  background: var(--color-border);
  margin-top: 18rpx;
}

.step-line-active {
  background: var(--gradient-primary);
}

/* 联系提示 */
.pending-tip {
  display: flex;
  align-items: center;
  gap: 10rpx;
  text-align: left;
  padding: 16rpx 20rpx;
  margin-bottom: 32rpx;
  background: var(--color-primary-soft);
  border-radius: 12rpx;
  border-left: 6rpx solid var(--color-primary);
}

.tip-icon {
  font-size: 24rpx;
}

.tip-text {
  font-size: 22rpx;
  color: var(--color-text-secondary);
  line-height: 1.4;
}

/* 操作区 */
:deep(.pending-refresh-btn) {
  border-radius: var(--radius-sm);
  font-size: 30rpx;
  font-weight: 600;
}

.pending-switch {
  display: inline-block;
  margin-top: 24rpx;
  font-size: 25rpx;
  color: var(--color-primary);
  padding: 8rpx 16rpx;
}

.pending-switch:active {
  opacity: 0.7;
}
</style>
