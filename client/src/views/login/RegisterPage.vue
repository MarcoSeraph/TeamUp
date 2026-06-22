<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { showLoadingToast, closeToast, showToast } from 'vant'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const userStore = useUserStore()

const username = ref('')
const password = ref('')
const confirmPassword = ref('')
const jerseyNumber = ref('')
const position = ref('')
const showPositionPicker = ref(false)
const loading = ref(false)

const positionOptions = [
  { text: '前锋 (ST)', value: 'ST' },
  { text: '左边锋 (LW)', value: 'LW' },
  { text: '右边锋 (RW)', value: 'RW' },
  { text: '前腰 (CAM)', value: 'CAM' },
  { text: '中前卫 (CM)', value: 'CM' },
  { text: '后腰 (CDM)', value: 'CDM' },
  { text: '中后卫 (CB)', value: 'CB' },
  { text: '左后卫 (LB)', value: 'LB' },
  { text: '右后卫 (RB)', value: 'RB' },
  { text: '守门员 (GK)', value: 'GK' },
]

function onPositionConfirm({ selectedValues }: { selectedValues: string[] }) {
  if (selectedValues && selectedValues[0]) {
    position.value = selectedValues[0]
  }
  showPositionPicker.value = false
}

function getPositionLabel(val: string): string {
  const found = positionOptions.find((p) => p.value === val)
  return found ? found.text : '请选择位置'
}

async function handleRegister() {
  if (!username.value.trim()) {
    showToast('请输入用户名')
    return
  }
  if (username.value.trim().length < 2) {
    showToast('用户名至少2个字符')
    return
  }
  if (!password.value) {
    showToast('请输入密码')
    return
  }
  if (password.value.length < 6) {
    showToast('密码至少6个字符')
    return
  }
  if (password.value !== confirmPassword.value) {
    showToast('两次密码不一致')
    return
  }
  if (!position.value) {
    showToast('请选择场上位置')
    return
  }

  const parsedJersey = jerseyNumber.value.trim()
  const jerseyNum = parsedJersey ? parseInt(parsedJersey, 10) : undefined
  if (parsedJersey && (isNaN(jerseyNum!) || jerseyNum! < 0 || jerseyNum! > 999)) {
    showToast('球衣号码必须在 0-999 之间')
    return
  }

  loading.value = true
  showLoadingToast({ message: '注册中...', forbidClick: true, duration: 0 })

  try {
    await userStore.register({
      username: username.value.trim(),
      password: password.value,
      jersey_number: jerseyNum,
      position: position.value,
    })
    closeToast()
    showToast({ message: '注册成功 ⚽', position: 'top', type: 'success' })
    router.replace('/')
  } catch {
    closeToast()
  } finally {
    loading.value = false
  }
}

function goBack() {
  router.back()
}
</script>

<template>
  <div class="register-page">
    <!-- Decorative background -->
    <div class="bg-decoration">
      <div class="bg-circle bg-circle-1"></div>
      <div class="bg-circle bg-circle-2"></div>
    </div>

    <!-- NavBar -->
    <van-nav-bar
      title="注册账号"
      left-arrow
      :border="false"
      class="custom-navbar"
      @click-left="goBack"
    />

    <!-- Brand -->
    <div class="brand-mini">
      <span class="brand-emoji">⚽</span>
      <h2 class="brand-title">加入 TeamUp</h2>
      <p class="brand-sub">创建账号，开始组队踢球</p>
    </div>

    <!-- Register Form -->
    <div class="form-card glass-card">
      <div class="form-fields">
        <div class="field-group">
          <label class="field-label">用户名</label>
          <van-field
            v-model="username"
            placeholder="至少2个字符"
            :border="false"
            class="custom-field"
            autocomplete="username"
          >
            <template #left-icon>
              <van-icon name="manager-o" class="field-icon" />
            </template>
          </van-field>
        </div>

        <div class="field-group">
          <label class="field-label">密码</label>
          <van-field
            v-model="password"
            type="password"
            placeholder="至少6个字符"
            :border="false"
            class="custom-field"
            autocomplete="new-password"
          >
            <template #left-icon>
              <van-icon name="lock" class="field-icon" />
            </template>
          </van-field>
        </div>

        <div class="field-group">
          <label class="field-label">确认密码</label>
          <van-field
            v-model="confirmPassword"
            type="password"
            placeholder="再次输入密码"
            :border="false"
            class="custom-field"
            autocomplete="new-password"
          >
            <template #left-icon>
              <van-icon name="lock" class="field-icon" />
            </template>
          </van-field>
        </div>

        <div class="field-group">
          <label class="field-label">球衣号码</label>
          <van-field
            v-model="jerseyNumber"
            type="digit"
            placeholder="你的球衣号码 (0-999)"
            :border="false"
            class="custom-field"
            maxlength="3"
          >
            <template #left-icon>
              <van-icon name="label-o" class="field-icon" />
            </template>
          </van-field>
        </div>

        <div class="field-group">
          <label class="field-label">场上位置</label>
          <van-field
            :model-value="position ? getPositionLabel(position) : ''"
            placeholder="请选择位置"
            :border="false"
            class="custom-field"
            readonly
            is-link
            @click="showPositionPicker = true"
          >
            <template #left-icon>
              <van-icon name="aim" class="field-icon" />
            </template>
          </van-field>
        </div>
      </div>

      <van-button
        block
        :loading="loading"
        loading-text="注册中..."
        class="register-btn gradient-btn"
        @click="handleRegister"
      >
        注 册
      </van-button>

      <div class="form-footer">
        <span class="footer-text">已有账号？</span>
        <span class="footer-link" @click="goBack">返回登录</span>
      </div>
    </div>

    <!-- Position Picker -->
    <van-popup
      v-model:show="showPositionPicker"
      position="bottom"
      round
      class="dark-popup"
    >
      <van-picker
        :columns="positionOptions"
        @confirm="onPositionConfirm"
        @cancel="showPositionPicker = false"
        confirm-button-text="确认"
        cancel-button-text="取消"
      />
    </van-popup>
  </div>
</template>

<style scoped>
.register-page {
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--gradient-dark);
  position: relative;
  overflow: hidden;
  padding-bottom: 40px;
}

.bg-decoration {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.bg-circle {
  position: absolute;
  border-radius: 50%;
  filter: blur(80px);
  opacity: 0.12;
}

.bg-circle-1 {
  width: 250px;
  height: 250px;
  background: var(--color-primary);
  top: -60px;
  left: -80px;
  animation: float 8s ease-in-out infinite;
}

.bg-circle-2 {
  width: 180px;
  height: 180px;
  background: var(--color-accent);
  bottom: 50px;
  right: -40px;
  animation: float 10s ease-in-out infinite reverse;
}

/* NavBar */
.custom-navbar {
  background: transparent !important;
  position: relative;
  z-index: 2;
}

:deep(.custom-navbar .van-nav-bar__title) {
  color: var(--color-text);
  font-weight: 600;
}

/* Brand */
.brand-mini {
  text-align: center;
  padding: 8px 24px 24px;
  position: relative;
  z-index: 1;
}

.brand-emoji {
  font-size: 40px;
  display: block;
  margin-bottom: 8px;
  animation: float 3s ease-in-out infinite;
}

.brand-title {
  font-size: 24px;
  font-weight: 700;
  background: var(--gradient-primary);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.brand-sub {
  font-size: 13px;
  color: var(--color-text-muted);
  margin-top: 4px;
}

/* Form */
.form-card {
  margin: 0 24px;
  padding: 28px 20px;
  position: relative;
  z-index: 1;
}

.form-fields {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 24px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-secondary);
  padding-left: 4px;
}

.custom-field {
  background: var(--color-bg-input) !important;
  border-radius: var(--radius-md) !important;
  overflow: hidden;
}

:deep(.custom-field input) {
  color: var(--color-text) !important;
}

:deep(.custom-field .van-field__left-icon) {
  margin-right: 8px;
}

.field-icon {
  color: var(--color-primary) !important;
  font-size: 18px !important;
}

.register-btn {
  height: 48px !important;
  font-size: 16px !important;
  letter-spacing: 4px;
  box-shadow: 0 4px 16px rgba(16, 185, 129, 0.3);
  transition: all 0.3s ease;
}

.register-btn:active {
  transform: scale(0.98);
}

.form-footer {
  text-align: center;
  margin-top: 20px;
}

.footer-text {
  font-size: 14px;
  color: var(--color-text-muted);
}

.footer-link {
  font-size: 14px;
  color: var(--color-primary);
  font-weight: 600;
  margin-left: 4px;
  cursor: pointer;
}

.dark-popup {
  background: var(--color-bg-card) !important;
}
</style>
