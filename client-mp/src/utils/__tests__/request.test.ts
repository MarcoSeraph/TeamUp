import { describe, it, expect, vi } from 'vitest'
import { get, post, API_BASE_URL, ASSET_ORIGIN, AUTH_EXPIRED_EVENT } from '../request'
import { STORAGE_KEYS } from '../storage'
import type { ApiResponse } from '@/types'

type ReqOptions = {
  url: string
  method: string
  data?: Record<string, unknown>
  header?: Record<string, string>
  success: (res: { statusCode: number; data: unknown }) => void
  fail: (err: { errMsg: string }) => void
}

function mockUniRequest(handler: (options: ReqOptions) => void) {
  ;(uni.request as unknown as ReturnType<typeof vi.fn>).mockImplementation(handler)
}

describe('request 封装 (mp)', () => {
  it('resolves ApiResponse when code === 200 and attaches Bearer token', async () => {
    uni.setStorageSync(STORAGE_KEYS.TOKEN, 'tok-1')
    let captured: ReqOptions | null = null
    mockUniRequest((options) => {
      captured = options
      options.success({
        statusCode: 200,
        data: { code: 200, data: { id: 1 }, msg: 'ok' },
      })
    })

    const res = await get<{ id: number }>('/auth/profile')
    expect(res.code).toBe(200)
    expect(res.data.id).toBe(1)
    expect(captured!.url).toBe(`${API_BASE_URL}/auth/profile`)
    expect(captured!.header!.Authorization).toBe('Bearer tok-1')
  })

  it('omits Authorization header without token', async () => {
    let captured: ReqOptions | null = null
    mockUniRequest((options) => {
      captured = options
      options.success({ statusCode: 200, data: { code: 200, data: null, msg: 'ok' } })
    })

    await get('/auth/profile')
    expect(captured!.header!.Authorization).toBeUndefined()
  })

  it('business code 401 clears auth state and redirects to login', async () => {
    uni.setStorageSync(STORAGE_KEYS.TOKEN, 'tok-1')
    uni.setStorageSync(STORAGE_KEYS.USER_INFO, { id: 1 })
    mockUniRequest((options) => {
      options.success({ statusCode: 200, data: { code: 401, data: null, msg: 'Token has expired' } })
    })

    await expect(get('/auth/profile')).rejects.toThrow('Token has expired')
    expect(uni.getStorageSync(STORAGE_KEYS.TOKEN)).toBe('')
    expect(uni.getStorageSync(STORAGE_KEYS.USER_INFO)).toBe('')
    expect(uni.reLaunch).toHaveBeenCalledWith({ url: '/pages/login/index' })
    expect(uni.showToast).toHaveBeenCalled()
  })

  // 回归：401 只清 storage 会让 Pinia 内存态残留 token，
  // 登录页据此判定「已登录」而卡在「等待审核中」无法自愈。
  it('401 时广播 auth:expired，交给 App.vue 重置内存 store', async () => {
    uni.setStorageSync(STORAGE_KEYS.TOKEN, 'tok-1')
    mockUniRequest((options) => {
      options.success({ statusCode: 200, data: { code: 401, data: null, msg: 'expired' } })
    })

    await expect(get('/auth/profile')).rejects.toThrow('expired')
    expect(uni.$emit).toHaveBeenCalledWith(AUTH_EXPIRED_EVENT)
  })

  it('http statusCode 401 is treated the same', async () => {
    uni.setStorageSync(STORAGE_KEYS.TOKEN, 'tok-1')
    mockUniRequest((options) => {
      options.success({ statusCode: 401, data: { code: 401, data: null, msg: '' } })
    })

    await expect(get('/auth/profile')).rejects.toThrow()
    expect(uni.getStorageSync(STORAGE_KEYS.TOKEN)).toBe('')
    expect(uni.reLaunch).toHaveBeenCalled()
  })

  it('other business codes toast and reject', async () => {
    mockUniRequest((options) => {
      options.success({ statusCode: 200, data: { code: 400, data: null, msg: '用户名已存在' } })
    })

    await expect(post('/auth/register', { username: 'a', password: 'b' })).rejects.toThrow('用户名已存在')
    expect(uni.showToast).toHaveBeenCalledWith(expect.objectContaining({ title: '用户名已存在' }))
  })

  it('network fail toasts and rejects', async () => {
    mockUniRequest((options) => {
      options.fail({ errMsg: 'request:fail timeout' })
    })

    await expect(get('/auth/profile')).rejects.toThrow('request:fail timeout')
    expect(uni.showToast).toHaveBeenCalled()
  })

  it('ASSET_ORIGIN strips /api suffix', () => {
    expect(ASSET_ORIGIN).not.toMatch(/\/api\/?$/)
  })
})

describe('resolveAssetUrl (mp)', () => {
  it(' absolutizes relative /uploads paths', async () => {
    const { resolveAssetUrl } = await import('../asset')
    expect(resolveAssetUrl('/uploads/a.png')).toBe(`${ASSET_ORIGIN}/uploads/a.png`)
  })

  it('keeps absolute / protocol-relative / local / empty paths', async () => {
    const { resolveAssetUrl } = await import('../asset')
    expect(resolveAssetUrl('https://cdn.example.com/a.png')).toBe('https://cdn.example.com/a.png')
    expect(resolveAssetUrl('//cdn.example.com/a.png')).toBe('//cdn.example.com/a.png')
    expect(resolveAssetUrl('wxfile://tmp/a.png')).toBe('wxfile://tmp/a.png')
    expect(resolveAssetUrl('data:image/png;base64,xxx')).toBe('data:image/png;base64,xxx')
    expect(resolveAssetUrl('/static/logo.png')).toBe('/static/logo.png')
    expect(resolveAssetUrl('')).toBe('')
    expect(resolveAssetUrl(null)).toBe('')
  })

  it('adds missing leading slash for bare relative paths', async () => {
    const { resolveAssetUrl } = await import('../asset')
    expect(resolveAssetUrl('uploads/a.png')).toBe(`${ASSET_ORIGIN}/uploads/a.png`)
  })
})
