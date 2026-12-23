import { useEffect, useState } from 'react'
import { getCurrentWebview } from '@tauri-apps/api/webview'
import { logger } from '@/lib/logger'
import { openFolder } from '@/lib/organizer/session'

/** Open a folder dropped on the window. Returns true while one hovers over it. */
export function useFolderDrop(): boolean {
  const [isOver, setIsOver] = useState(false)

  useEffect(() => {
    let isMounted = true
    let unlisten: (() => void) | null = null

    const subscribe = async () => {
      try {
        const stop = await getCurrentWebview().onDragDropEvent(
          ({ payload }) => {
            setIsOver(payload.type === 'enter' || payload.type === 'over')
            if (payload.type === 'drop' && payload.paths[0]) {
              void openFolder(payload.paths[0])
            }
          }
        )
        if (isMounted) unlisten = stop
        else stop()
      } catch (error) {
        logger.warn('Folder drop is not available', { error })
      }
    }
    void subscribe()

    return () => {
      isMounted = false
      unlisten?.()
    }
  }, [])

  return isOver
}
