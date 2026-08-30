import { ref } from 'vue'
import { getString } from '@/utils/storage'
import { STORAGE_KEYS } from '@/utils/storage'
import { ASSET_ORIGIN } from '@/utils/request'
import { navTo } from '@/utils/nav'

/**
 * 实时通知（Task 4.2）：WebSocket 替代 H5 的 SSE（W2）。
 *
 * - 事件语义与后端一致：'connected' / 'lineup_published'，消息为 JSON { event, data }。
 * - 保留 H5 useSSE 的重连退避（5s 固定间隔）。
 * - 小程序生命周期：App onHide 断连 / onShow 重连（由 App.vue 接线）。
 * - 降级开关：WS 多次失败或 setPollingFallback(true) 后，退化为定时轮询
 *   （周期性触发注册的刷新回调，功能可用但非实时）。
 */

type LineupPublishedData = {
  match_id: number
  lineup_id?: number
  set_number?: number
  match_title: string
}

type SocketFrame = { event: string; data: unknown }

const RECONNECT_INTERVAL = 5000
const MAX_FAILURES_BEFORE_FALLBACK = 5
const POLLING_INTERVAL = 60_000

const connected = ref(false)
let socketTask: UniApp.SocketTask | null = null
let reconnectTimer: ReturnType<typeof setTimeout> | null = null
let pollingTimer: ReturnType<typeof setInterval> | null = null
let failureCount = 0
let disposed = false
let pollingFallback = false

/** lineup_published / 轮询刷新的订阅者（比赛列表、详情等页面注册） */
const refreshListeners = new Set<(data?: LineupPublishedData) => void>()

export function onLineupPublished(cb: (data?: LineupPublishedData) => void): () => void {
  refreshListeners.add(cb)
  return () => refreshListeners.delete(cb)
}

/** 显式启用轮询降级（也可由连续失败自动触发） */
export function setPollingFallback(enabled: boolean): void {
  pollingFallback = enabled
  if (enabled) {
    disconnect()
    startPolling()
  } else {
    stopPolling()
  }
}

function startPolling() {
  if (pollingTimer) return
  pollingTimer = setInterval(() => {
    for (const cb of refreshListeners) {
      try {
        cb()
      } catch {
        // 页面可能已销毁
      }
    }
  }, POLLING_INTERVAL)
}

function stopPolling() {
  if (pollingTimer) {
    clearInterval(pollingTimer)
    pollingTimer = null
  }
}

function buildWsUrl(): string {
  const token = encodeURIComponent(getString(STORAGE_KEYS.TOKEN))
  return `${ASSET_ORIGIN.replace(/^http/, 'ws')}/ws/lineup?token=${token}`
}

function handleFrame(frame: SocketFrame) {
  if (frame.event === 'connected') {
    connected.value = true
    return
  }
  if (frame.event === 'lineup_published') {
    handleLineupPublished(frame.data as LineupPublishedData)
  }
}

function handleLineupPublished(data: LineupPublishedData) {
  const setLabel = data.set_number ? `阵容${data.set_number}` : '阵容'
  uni.showModal({
    title: '阵容已发布',
    content: `📋 「${data.match_title}」${setLabel}已发布！`,
    confirmText: '查看阵容',
    cancelText: '知道了',
    success: (res) => {
      if (res.confirm) {
        navTo(`/pagesTactical/lineup/view?id=${data.match_id}`)
      }
    },
  })

  // 通知订阅页面刷新
  for (const cb of refreshListeners) {
    try {
      cb(data)
    } catch {
      // 页面可能已销毁
    }
  }
}

function connect() {
  if (pollingFallback) {
    startPolling()
    return
  }
  const token = getString(STORAGE_KEYS.TOKEN)
  if (!token) return

  // Close existing connection if any
  disconnect()

  try {
    socketTask = uni.connectSocket({
      url: buildWsUrl(),
      success: () => {},
      fail: () => {},
    })
    if (!socketTask) {
      scheduleReconnect()
      return
    }

    socketTask.onOpen(() => {
      connected.value = true
      failureCount = 0
    })

    socketTask.onMessage((msg) => {
      try {
        const frame = JSON.parse(String(msg.data)) as SocketFrame
        handleFrame(frame)
      } catch {
        // ignore malformed frames
      }
    })

    socketTask.onClose(() => {
      connected.value = false
      scheduleReconnect()
    })

    socketTask.onError(() => {
      connected.value = false
      failureCount++
      if (failureCount >= MAX_FAILURES_BEFORE_FALLBACK) {
        // 连续失败 → 降级为轮询（功能可用，非实时）
        pollingFallback = true
        disconnect()
        startPolling()
        return
      }
      scheduleReconnect()
    })
  } catch {
    scheduleReconnect()
  }
}

function scheduleReconnect() {
  if (disposed || pollingFallback) return
  if (reconnectTimer) clearTimeout(reconnectTimer)
  reconnectTimer = setTimeout(() => {
    if (!disposed && getString(STORAGE_KEYS.TOKEN)) {
      connect()
    }
  }, RECONNECT_INTERVAL)
}

function disconnect() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
  if (socketTask) {
    try {
      socketTask.close({})
    } catch {
      // already closed
    }
    socketTask = null
  }
  connected.value = false
}

export function useWS() {
  return { connected, connect, disconnect }
}
