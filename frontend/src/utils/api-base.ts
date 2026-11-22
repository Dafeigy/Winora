/**
 * URL helpers shared by the browser build and the Tauri desktop client.
 * Browser deployments stay same-origin; desktop requests use the configured
 * public service URL (which may include a reverse-proxy subpath).
 */

const SERVICE_URL_KEY = 'weknora_desktop_service_url'

let desktopServiceBase = ''
let desktopRuntime = false

export function isDesktopRuntime(): boolean {
  return desktopRuntime || (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window)
}

export function frontendBasePath(): string {
  return (import.meta.env?.BASE_URL || '/').replace(/\/$/, '')
}

export function getServiceBaseUrl(): string {
  if (isDesktopRuntime()) return desktopServiceBase || localStorage.getItem(SERVICE_URL_KEY) || ''
  return ''
}

/** Public URL for generated invitations, embeds and CLI configuration. */
export function getPublicServiceBaseUrl(): string {
  return getServiceBaseUrl() || (typeof window !== 'undefined' && window.location.origin !== 'null' ? window.location.origin : '')
}

/** Legacy name retained for API callers: desktop returns the service prefix. */
export function getApiBaseUrl(): string {
  return isDesktopRuntime() ? getServiceBaseUrl() : frontendBasePath()
}

export function serviceURL(path: string): string {
  const serviceBase = getServiceBaseUrl()
  if (!serviceBase) return `${frontendBasePath()}${path.startsWith('/') ? path : `/${path}`}`
  return `${serviceBase}${path.startsWith('/') ? path : `/${path}`}`
}

export function serviceWebSocketURL(path: string): string {
  const serviceBase = getServiceBaseUrl()
  if (serviceBase) {
    const url = new URL(serviceBase)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    url.pathname = `${url.pathname.replace(/\/$/, '')}/${path.replace(/^\//, '')}`
    return url.toString()
  }
  const base = frontendBasePath()
  const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
  return `${protocol}://${window.location.host}${base}${path.startsWith('/') ? path : `/${path}`}`
}

export function setDesktopServiceBaseUrl(value: string) {
  desktopServiceBase = value
}

export function setDesktopRuntime(value: boolean) {
  desktopRuntime = value
}

export const DESKTOP_SERVICE_URL_KEY = SERVICE_URL_KEY
