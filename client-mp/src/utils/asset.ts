import { ASSET_ORIGIN } from '@/utils/request'

/**
 * 图片 URL 绝对化：库里存的是相对路径（/uploads/...），
 * 小程序 <image> 需要完整 https URL（plan 第四节「域名与资源」）。
 *
 * - '/uploads/abc.png'        → `${ASSET_ORIGIN}/uploads/abc.png`
 * - 'https://cdn.example.com' → 原样返回
 * - '' / null / undefined     → ''
 */
export function resolveAssetUrl(path?: string | null): string {
  if (!path) return ''
  if (/^(https?:)?\/\//i.test(path) || /^(wxfile|blob|data):/i.test(path) || path.startsWith('/static/')) {
    return path
  }
  return `${ASSET_ORIGIN}${path.startsWith('/') ? '' : '/'}${path}`
}
