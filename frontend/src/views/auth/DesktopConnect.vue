<template>
  <main class="connect-page">
    <form class="connect-card" @submit.prevent="connect">
      <img class="brand" src="@/assets/img/weknora.png" alt="WeKnora" />
      <h1>连接 WeKnora 服务</h1>
      <p class="intro">输入标准版部署对客户端开放的服务入口。同一个桌面客户端可连接不同部署。</p>
      <label for="service-url">服务地址</label>
      <input id="service-url" v-model="url" type="url" autocomplete="url" placeholder="https://weknora.example.com" required />
      <p v-if="showDevHint" class="hint">本地开发默认使用 http://localhost</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="primary" type="submit" :disabled="busy">{{ busy ? '正在检查服务…' : '检测并连接' }}</button>
      <button v-if="configured" class="secondary" type="button" @click="cancel">返回登录</button>
      <p class="footnote">地址可以包含反向代理子路径，例如 https://example.com/weknora；不要填写 /api/v1。</p>
    </form>
  </main>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { clearAuthStorage } from '@/utils/authRefresh'
import { DESKTOP_DEFAULT_SERVICE_URL, checkService, isServiceConfigured, normalizeServiceBaseUrl, persistServiceBaseUrl } from '@/utils/desktopConfig'
import { getServiceBaseUrl, isDesktopRuntime } from '@/utils/api-base'

const route = useRoute()
const router = useRouter()
const url = ref('')
const busy = ref(false)
const error = ref('')
const configured = ref(false)
const showDevHint = import.meta.env.DEV

onMounted(() => {
  url.value = getServiceBaseUrl() || DESKTOP_DEFAULT_SERVICE_URL
  configured.value = isServiceConfigured() && Boolean(getServiceBaseUrl())
})

async function connect() {
  error.value = ''
  busy.value = true
  try {
    const nextBase = normalizeServiceBaseUrl(url.value)
    await checkService(nextBase)
    const previousBase = getServiceBaseUrl()
    const switchingServer = Boolean(previousBase && previousBase !== nextBase)
    if (switchingServer) {
      clearAuthStorage()
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith('weknora_') && key !== 'weknora_desktop_service_url') localStorage.removeItem(key)
      }
      sessionStorage.clear()
    }
    await persistServiceBaseUrl(nextBase)
    await router.replace({ path: '/login', query: route.query })
    if (switchingServer) window.location.reload()
  } catch (err) {
    error.value = err instanceof Error ? err.message : '服务检查失败，请检查地址和网络后重试'
  } finally {
    busy.value = false
  }
}

function cancel() {
  router.replace('/login')
}
</script>

<style scoped>
.connect-page { min-height: 100vh; display: grid; place-items: center; padding: 24px; background: radial-gradient(circle at 20% 10%, #dceaff 0, transparent 38%), #f5f7fb; color: #172033; }
.connect-card { width: min(100%, 440px); display: flex; flex-direction: column; gap: 14px; padding: 36px; border: 1px solid #e5eaf2; border-radius: 18px; background: #fff; box-shadow: 0 18px 54px #24365217; }
.brand { width: 52px; height: 52px; object-fit: contain; }
h1 { margin: 4px 0 0; font-size: 24px; }
.intro, .footnote, .hint { margin: 0; color: #65728a; font-size: 14px; line-height: 1.6; }
label { margin-top: 6px; font-size: 14px; font-weight: 600; }
input { width: 100%; box-sizing: border-box; padding: 12px 14px; border: 1px solid #cbd4e2; border-radius: 9px; font: inherit; outline-color: #3274d9; }
.hint { margin-top: -9px; font-size: 12px; }
.error { margin: 0; color: #b42318; font-size: 13px; line-height: 1.5; }
button { min-height: 42px; border-radius: 9px; font: inherit; cursor: pointer; }
.primary { border: 0; background: #246bce; color: white; font-weight: 600; }
.primary:disabled { opacity: .65; cursor: wait; }
.secondary { border: 1px solid #d8dfeb; background: white; color: #344054; }
.footnote { margin-top: 2px; font-size: 12px; }
</style>
