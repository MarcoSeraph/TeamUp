import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useWS, onLineupPublished, setPollingFallback } from '../useWS'
import { STORAGE_KEYS } from '@/utils/storage'

// 捕获 SocketTask 模拟对象（对齐 uni SocketTask API：onOpen/onMessage/onClose/onError）
let lastSocket: any

function makeSocketTask() {
  const handlers: Record<string, Function[]> = {}
  const reg = (evt: string) => (cb: Function) => {
    handlers[evt] = handlers[evt] || []
    handlers[evt].push(cb)
  }
  const task = {
    onOpen: reg('open'),
    onMessage: reg('message'),
    onClose: reg('close'),
    onError: reg('error'),
    emit(evt: string, payload?: unknown) {
      for (const cb of handlers[evt] || []) cb(payload)
    },
    close: vi.fn(),
    send: vi.fn(),
  }
  lastSocket = task
  return task
}

describe('useWS (mp)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    lastSocket = undefined
    ;(uni.connectSocket as unknown as ReturnType<typeof vi.fn>).mockImplementation(() =>
      makeSocketTask()
    )
    uni.setStorageSync(STORAGE_KEYS.TOKEN, 'tok-1')
  })

  afterEach(() => {
    setPollingFallback(false)
    useWS().disconnect()
    vi.useRealTimers()
  })

  it('connects with token and handles connected/lineup_published frames', () => {
    const { connected, connect } = useWS()
    connect()

    expect(uni.connectSocket).toHaveBeenCalledWith(
      expect.objectContaining({
        url: expect.stringContaining('/ws/lineup?token=tok-1'),
      })
    )

    lastSocket.emit('open')
    expect(connected.value).toBe(true)

    const cb = vi.fn()
    const off = onLineupPublished(cb)

    lastSocket.emit('message', {
      data: JSON.stringify({
        event: 'lineup_published',
        data: { match_id: 5, match_title: '友谊赛', set_number: 1 },
      }),
    })

    expect(cb).toHaveBeenCalledWith(
      expect.objectContaining({ match_id: 5, match_title: '友谊赛' })
    )
    off()
  })

  it('reconnects after close', () => {
    const { connect, connected } = useWS()
    connect()
    lastSocket.emit('open')
    expect(connected.value).toBe(true)

    lastSocket.emit('close', {})
    expect(connected.value).toBe(false)

    vi.advanceTimersByTime(6000)
    expect(uni.connectSocket).toHaveBeenCalledTimes(2)
  })

  it('falls back to polling when explicitly enabled', () => {
    setPollingFallback(true)

    const { connect } = useWS()
    connect()
    expect(uni.connectSocket).not.toHaveBeenCalled()

    const cb = vi.fn()
    onLineupPublished(cb)
    vi.advanceTimersByTime(61_000)
    expect(cb).toHaveBeenCalled()
  })

  it('auto-falls back to polling after repeated failures', () => {
    const { connect } = useWS()
    const cb = vi.fn()
    onLineupPublished(cb)

    // 连续失败 5 次 → 自动降级轮询
    for (let i = 0; i < 5; i++) {
      connect()
      lastSocket.emit('error', {})
    }
    expect(uni.connectSocket).toHaveBeenCalledTimes(5)

    // 降级后再 connect 不再建立 WS，轮询生效
    connect()
    expect(uni.connectSocket).toHaveBeenCalledTimes(5)
    vi.advanceTimersByTime(61_000)
    expect(cb).toHaveBeenCalled()
  })
})
