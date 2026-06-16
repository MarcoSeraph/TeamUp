<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { showLoadingToast, closeToast, showToast } from 'vant'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const userStore = useUserStore()

const username = ref('')
const password = ref('')
const loading = ref(false)

async function handleLogin() {
  if (!username.value.trim()) {
    showToast('请输入用户名')
    return
  }
  if (!password.value.trim()) {
    showToast('请输入密码')
    return
  }

  loading.value = true
  showLoadingToast({ message: '登录中...', forbidClick: true, duration: 0 })

  try {
    await userStore.login(username.value.trim(), password.value)
    closeToast()
    showToast({ message: '登录成功 ⚽', position: 'top', type: 'success' })
    const redirect = (router.currentRoute.value.query.redirect as string) || '/'
    router.replace(redirect)
  } catch {
    closeToast()
  } finally {
    loading.value = false
  }
}

function goRegister() {
  router.push('/register')
}
</script>

<template>
  <div class="login-page">
    <!-- Decorative background elements -->
    <div class="bg-decoration">
      <div class="bg-circle bg-circle-1"></div>
      <div class="bg-circle bg-circle-2"></div>
      <div class="bg-circle bg-circle-3"></div>
    </div>

    <!-- Brand Header -->
    <div class="brand-section">
      <div class="logo-container">
        <div class="logo-ball">⚽</div>
      </div>
      <h1 class="brand-title">TeamUp</h1>
      <p class="brand-subtitle">球队管理 · 一起踢球</p>
      <div class="accent-line"></div>
    </div>

    <!-- Login Form -->
    <div class="form-card glass-card">
      <div class="form-header">
        <h2>欢迎回来</h2>
        <p>登录你的账号继续</p>
      </div>

      <div class="form-fields">
        <div class="field-group">
          <label class="field-label">用户名</label>
          <van-field
            v-model="username"
            placeholder="请输入用户名"
            :border="false"
            class="custom-field"
            autocomplete="username"
            @keyup.enter="handleLogin"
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
            placeholder="请输入密码"
            :border="false"
            class="custom-field"
            autocomplete="current-password"
            @keyup.enter="handleLogin"
          >
            <template #left-icon>
              <van-icon name="lock" class="field-icon" />
            </template>
          </van-field>
        </div>
      </div>

      <van-button
        block
        :loading="loading"
        loading-text="登录中..."
        class="login-btn gradient-btn"
        @click="handleLogin"
      >
        登 录
      </van-button>

      <div class="form-footer">
        <span class="footer-text">还没有账号？</span>
        <span class="footer-link" @click="goRegister">立即注册</span>
      </div>
    </div>

    <!-- Bottom decoration -->
    <div class="bottom-decoration">
      <p class="copyright">© 2024 TeamUp · 让踢球更简单</p>
    </div>
  </div>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--gradient-dark);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0 24px;
  position: relative;
  overflow: hidden;
}

/* Background decoration */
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
  opacity: 0.15;
}

.bg-circle-1 {
  width: 300px;
  height: 300px;
  background: var(--color-primary);
  top: -100px;
  right: -80px;
  animation: float 8s ease-in-out infinite;
}

.bg-circle-2 {
  width: 200px;
  height: 200px;
  background: var(--color-accent);
  bottom: 100px;
  left: -60px;
  animation: float 10s ease-in-out infinite reverse;
}

.bg-circle-3 {
  width: 150px;
  height: 150px;
  background: var(--color-primary-light);
  top: 40%;
  right: -40px;
  animation: float 6s ease-in-out infinite 2s;
}

/* Brand */
.brand-section {
  margin-top: 80px;
  text-align: center;
  z-index: 1;
}

.logo-container {
  margin-bottom: 16px;
}

.logo-ball {
  font-size: 64px;
  animation: float 3s ease-in-out infinite;
  filter: drop-shadow(0 8px 24px rgba(16, 185, 129, 0.3));
}

.brand-title {
  font-size: 36px;
  font-weight: 800;
  background: var(--gradient-primary);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  letter-spacing: 2px;
}

.brand-subtitle {
  font-size: 14px;
  color: var(--color-text-secondary);
  margin-top: 8px;
  letter-spacing: 4px;
}

.accent-line {
  width: 40px;
  height: 3px;
  background: var(--gradient-primary);
  margin: 16px auto 0;
  border-radius: 2px;
  animation: shimmer 3s linear infinite;
  background-size: 200% 100%;
  background-image: linear-gradient(
    90deg,
    var(--color-primary) 0%,
    var(--color-accent) 50%,
    var(--color-primary) 100%
  );
}

/* Form Card */
.form-card {
  width: 100%;
  max-width: 375px;
  margin-top: 40px;
  padding: 32px 24px;
  z-index: 1;
}

.form-header {
  margin-bottom: 28px;
}

.form-header h2 {
  font-size: 22px;
  font-weight: 700;
  color: var(--color-text);
}

.form-header p {
  font-size: 14px;
  color: var(--color-text-muted);
  margin-top: 4px;
}

.form-fields {
  display: flex;
  flex-direction: column;
  gap: 20px;
  margin-bottom: 28px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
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

:deep(.custom-field .van-field__body) {
  padding: 0;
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

/* Button */
.login-btn {
  height: 48px !important;
  font-size: 16px !important;
  letter-spacing: 4px;
  box-shadow: 0 4px 16px rgba(16, 185, 129, 0.3);
  transition: all 0.3s ease;
}

.login-btn:active {
  transform: scale(0.98);
  box-shadow: 0 2px 8px rgba(16, 185, 129, 0.2);
}

/* Footer */
.form-footer {
  text-align: center;
  margin-top: 24px;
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
  transition: opacity 0.2s;
}

.footer-link:active {
  opacity: 0.7;
}

/* Bottom */
.bottom-decoration {
  margin-top: auto;
  padding: 24px 0;
  z-index: 1;
}

.copyright {
  font-size: 12px;
  color: var(--color-text-muted);
  text-align: center;
}
</style>
