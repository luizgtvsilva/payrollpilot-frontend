import { useCallback, useEffect, useState } from 'react'
import { api } from './api.ts'
import type { UploadStatus } from './api.ts'
import { isPolled } from './flow.ts'

export function usePolledUpload(id: string): { upload: UploadStatus | null; error: unknown; refresh: () => void } {
  const [upload, setUpload] = useState<UploadStatus | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const read = async () => {
      try {
        const next = await api<UploadStatus>(`/uploads/${id}`)
        if (cancelled) return
        setUpload(next)
        setError(null)
        if (isPolled(next.status)) timer = setTimeout(read, 2000)
      } catch (e) {
        if (!cancelled) setError(e)
      }
    }
    void read()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [id, tick])

  const refresh = useCallback(() => setTick((t) => t + 1), [])
  return { upload, error, refresh }
}
