import { ref, onUnmounted } from 'vue'
import { showToast, showNotify } from 'vant'

/**
 * SSE (Server-Sent Events) client for real-time line-up notifications.
 *
 * Usage:
 *   const { connect, disconnect } = useSSE()
 *   connect()  // call once when app starts
 */
export function useSSE() {
  let eventSource: EventSource | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let isMounted = true

  const connected = ref(false)

  function connect() {
    const token = localStorage.getItem('token')
    if (!token) return

    // Close existing connection if any
    disconnect()

    try {
      eventSource = new EventSource(`/api/lineup/events?token=${encodeURIComponent(token)}`)

      eventSource.addEventListener('connected', () => {
        connected.value = true
      })

      eventSource.addEventListener('lineup_published', (event) => {
        try {
          const data = JSON.parse((event as MessageEvent).data)
          handleLineupPublished(data)
        } catch {
          // ignore parse errors
        }
      })

      eventSource.onerror = () => {
        connected.value = false
        eventSource?.close()
        eventSource = null

        // Auto-reconnect after 5 seconds if still mounted
        if (isMounted) {
          if (reconnectTimer) clearTimeout(reconnectTimer)
          reconnectTimer = setTimeout(() => {
            connect()
          }, 5000)
        }
      }
    } catch {
      // SSE not supported or connection failed — silently ignore
    }
  }

  function disconnect() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
    if (eventSource) {
      eventSource.close()
      eventSource = null
    }
    connected.value = false
  }

  function handleLineupPublished(data: { match_id: number; set_number?: number; match_title: string }) {
    const setLabel = data.set_number ? `阵容${data.set_number}` : '阵容'
    // Show notification
    showNotify({
      type: 'primary',
      message: `📋 「${data.match_title}」${setLabel}已发布！`,
      duration: 4000,
      onClick: () => {
        // Navigate to lineup view
        const setParam = data.set_number ? `?set=${data.set_number}` : ''
        window.location.href = `/match/${data.match_id}/lineup${setParam}`
      },
    })

    showToast({
      message: `${setLabel}已发布：${data.match_title}`,
      icon: 'success',
      duration: 3000,
    })
  }

  onUnmounted(() => {
    isMounted = false
    disconnect()
  })

  return { connected, connect, disconnect }
}
