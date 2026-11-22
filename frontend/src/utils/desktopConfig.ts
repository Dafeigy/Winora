import { DESKTOP_SERVICE_URL_KEY, isDesktopRuntime, setDesktopRuntime, setDesktopServiceBaseUrl } from './api-base'

const CONFIG_STORE = 'desktop-settings.json'
const STORE_KEY = 'serviceBaseUrl'
let store: import('@tauri-apps/plugin-store').Store | null = null

export const DESKTOP_DEFAULT_SERVICE_URL = import.meta.env.VITE_DESKTOP_DEFAULT_SERVICE_URL
  || (import.meta.env.DEV ? 'http://localhost' : '')

export async function initializeDesktopConfig(): Promise<void> {
  const desktop = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
  setDesktopRuntime(desktop)
  if (!desktop) return

  const { Store } = await import('@tauri-apps/plugin-store')
  store = await Store.load(CONFIG_STORE, { autoSave: true })
  const stored = await store.get<string>(STORE_KEY)
  const value = stored || localStorage.getItem(DESKTOP_SERVICE_URL_KEY) || ''
  if (value) {
    setDesktopServiceBaseUrl(value)
    localStorage.setItem(DESKTOP_SERVICE_URL_KEY, value)
  }
}

export function normalizeServiceBaseUrl(input: string, allowInsecureLoopback = true): string {
  const value = input.trim()
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Error('请输入有效的服务地址，例如 https://weknora.example.com')
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('服务地址仅支持 http 或 https')
  if (url.username || url.password || url.search || url.hash) throw new Error('服务地址不能包含凭据、查询参数或片段')
  if (/\/api\/v1\/?$/i.test(url.pathname)) throw new Error('请填写服务入口地址，不要填写 /api/v1')
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname.toLowerCase())
  if (url.protocol === 'http:' && !(allowInsecureLoopback && loopback)) {
    throw new Error('正式服务地址必须使用 HTTPS')
  }
  url.pathname = url.pathname.replace(/\/+$/, '')
  return url.toString().replace(/\/$/, '')
}

export type ServiceCheckResult = { health: Response; authConfig: Response }

export async function checkService(baseUrl: string): Promise<ServiceCheckResult> {
  const base = normalizeServiceBaseUrl(baseUrl)
  let health: Response
  try {
    health = await fetch(`${base}/health`, { method: 'GET', signal: AbortSignal.timeout(8000) })
  } catch (error) {
    throw new Error(error instanceof TypeError ? '无法连接服务，请检查地址、网络或 HTTPS 证书' : '连接服务超时')
  }
  if (!health.ok) throw new Error(`服务健康检查失败（HTTP ${health.status}），请确认地址是部署入口`)

  let authConfig: Response
  try {
    authConfig = await fetch(`${base}/api/v1/auth/config`, { method: 'GET', signal: AbortSignal.timeout(8000) })
  } catch {
    throw new Error('无法读取 /api/v1/auth/config，请确认服务入口已转发 API 请求且允许桌面端跨域访问')
  }
  if (!authConfig.ok) throw new Error(`认证配置检查失败（HTTP ${authConfig.status}），请确认 URL 不是前端资源路径或 API 子路径`)
  const contentType = authConfig.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) {
    throw new Error('认证配置接口没有返回 JSON，请确认 /api/v1 已转发到 WeKnora 服务')
  }
  try {
    await authConfig.clone().json()
  } catch {
    throw new Error('认证配置接口响应格式无效')
  }
  return { health, authConfig }
}

export async function persistServiceBaseUrl(baseUrl: string): Promise<void> {
  const base = normalizeServiceBaseUrl(baseUrl)
  if (store) {
    await store.set(STORE_KEY, base)
    await store.save()
  }
  localStorage.setItem(DESKTOP_SERVICE_URL_KEY, base)
  setDesktopServiceBaseUrl(base)
}

export async function clearServiceBaseUrl(): Promise<void> {
  if (store) {
    await store.delete(STORE_KEY)
    await store.save()
  }
  localStorage.removeItem(DESKTOP_SERVICE_URL_KEY)
  setDesktopServiceBaseUrl('')
}

export function isServiceConfigured(): boolean {
  return !isDesktopRuntime() || Boolean(localStorage.getItem(DESKTOP_SERVICE_URL_KEY))
}
