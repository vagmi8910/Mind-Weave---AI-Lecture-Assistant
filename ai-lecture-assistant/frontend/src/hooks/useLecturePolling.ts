import { useEffect, useRef, useCallback } from 'react'
import { lectureAPI } from '@/lib/api'

/**
 * Poll a lecture's status until it reaches "completed" or "failed".
 * Calls onComplete when done, onUpdate on each tick.
 */
export function useLecturePolling(
  lectureId: string | null,
  currentStatus: string | undefined,
  options: {
    onUpdate?: (status: string) => void
    onComplete?: () => void
    intervalMs?: number
  } = {}
) {
  const { onUpdate, onComplete, intervalMs = 3000 } = options
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const stop = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!lectureId) return
    if (currentStatus === 'completed' || currentStatus === 'failed') return

    timerRef.current = setInterval(async () => {
      try {
        const res = await lectureAPI.getStatus(lectureId)
        const status = res.data.status
        onUpdate?.(status)
        if (status === 'completed' || status === 'failed') {
          stop()
          if (status === 'completed') onComplete?.()
        }
      } catch {
        stop()
      }
    }, intervalMs)

    return stop
  }, [lectureId, currentStatus, intervalMs, onUpdate, onComplete, stop])

  return { stopPolling: stop }
}
