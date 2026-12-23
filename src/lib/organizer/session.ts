/**
 * Everything that changes a sorting session. The keyboard, the dock, swipes
 * and the command palette all call these functions, so they behave the same.
 */
import { open } from '@tauri-apps/plugin-dialog'
import { revealItemInDir } from '@tauri-apps/plugin-opener'
import { toast } from 'sonner'
import i18n from '@/i18n/config'
import { logger } from '@/lib/logger'
import { commands } from '@/lib/tauri-bindings'
import { useOrganizerStore } from '@/store/organizer-store'
import type { SwipeDirection } from './config'
import { getOrganizerConfig, rememberFolder } from './config-query'
import { folderName } from './destinations'

/** How long a sorted clip takes to leave the stage. Matches SwipeCard. */
export const EXIT_MS = 180

/**
 * One file operation at a time. A second key press while a clip is moving is
 * dropped, because it would sort a clip nobody has seen yet.
 */
let busy = false

async function exclusively(task: () => Promise<void>): Promise<void> {
  if (busy) return
  busy = true
  try {
    await task()
  } finally {
    busy = false
  }
}

function exitDuration(): number {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 0
    : EXIT_MS
}

/** Load a folder of clips. The current session stays if loading fails. */
export async function openFolder(path: string): Promise<void> {
  await exclusively(async () => {
    const store = useOrganizerStore.getState()
    store.setLoading(true)
    try {
      const result = await commands.loadVideos(path)
      if (result.status === 'error') {
        toast.error(
          i18n.t('organizer.loadError', {
            folder: folderName(path),
            message: result.error,
          })
        )
        return
      }
      if (result.data.length === 0) {
        toast.info(i18n.t('organizer.noClips', { folder: folderName(path) }))
        return
      }
      store.setSourceDir(path)
      store.setClips(result.data)
      await rememberFolder(path).catch((error: unknown) => {
        logger.warn('Failed to save recent folders', { error })
      })
    } catch (error) {
      logger.error('Failed to open folder', { error })
      toast.error(i18n.t('toast.error.generic'))
    } finally {
      store.setLoading(false)
    }
  })
}

/** Ask for a folder, then load it. */
export async function pickFolder(): Promise<void> {
  try {
    const selected = await open({
      directory: true,
      multiple: false,
      title: i18n.t('organizer.selectFolder'),
    })
    if (typeof selected === 'string') await openFolder(selected)
  } catch (error) {
    logger.error('Failed to open the folder dialog', { error })
    toast.error(i18n.t('toast.error.generic'))
  }
}

/** Sort the clip on stage. It only leaves the queue once the file has moved. */
export async function sortCurrentClip(
  direction: SwipeDirection
): Promise<void> {
  await exclusively(async () => {
    const { clips, currentIndex, setLeaving, applyDecision } =
      useOrganizerStore.getState()
    const clip = clips[currentIndex]
    if (!clip) return

    const action = getOrganizerConfig().swipe[direction]
    setLeaving(direction)
    try {
      const [result] = await Promise.all([
        commands.processClip(clip, action),
        new Promise(resolve => setTimeout(resolve, exitDuration())),
      ])
      if (result.status === 'error') {
        toast.error(
          i18n.t('organizer.processError', {
            filename: clip.filename,
            message: result.error,
          })
        )
        return
      }
      applyDecision(action, result.data)
    } catch (error) {
      logger.error('Failed to sort clip', { error })
      toast.error(i18n.t('toast.error.generic'))
    } finally {
      setLeaving(null)
    }
  })
}

/** Put a sorted clip back: the latest one, or the one at `index`. */
export async function undoDecision(index?: number): Promise<void> {
  await exclusively(async () => {
    const { undoStack, undo } = useOrganizerStore.getState()
    const entry = undoStack[index ?? undoStack.length - 1]
    if (!entry) {
      toast.info(i18n.t('organizer.undo.empty'))
      return
    }
    try {
      const result = await commands.undoAction(
        entry.currentPath,
        entry.originalPath
      )
      if (result.status === 'error') {
        toast.error(
          i18n.t('organizer.undo.error', {
            filename: entry.clip.filename,
            message: result.error,
          })
        )
        return
      }
      undo(index)
      toast.success(
        i18n.t('organizer.undo.success', { filename: entry.clip.filename })
      )
    } catch (error) {
      logger.error('Failed to undo', { error })
      toast.error(i18n.t('toast.error.generic'))
    }
  })
}

/** Show a file in Finder, Explorer or the system file manager. */
export async function revealFile(path: string): Promise<void> {
  try {
    await revealItemInDir(path)
  } catch (error) {
    logger.error('Failed to reveal file', { error })
    toast.error(i18n.t('organizer.revealError', { name: folderName(path) }))
  }
}
