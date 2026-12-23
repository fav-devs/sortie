import { logger } from '@/lib/logger'
import { destinationKey } from '@/lib/organizer/destinations'
import {
  commands,
  type SwipeAction,
  type VideoClip,
} from '@/lib/tauri-bindings'
import { useAiStore } from '@/store/ai-store'
import { clipKey, toInsight, toRecord } from './insight'

const SAVE_DELAY_MS = 1000

/** Only write once the saved library was read, so it is never replaced by less. */
let loaded = false
let timer: ReturnType<typeof setTimeout> | undefined

export async function loadLibrary(): Promise<void> {
  if (loaded) return
  const result = await commands.loadClipLibrary()
  if (result.status === 'error') throw new Error(result.error)
  useAiStore.getState().setInsights(result.data.map(toInsight))
  loaded = true
}

async function saveLibrary(): Promise<void> {
  const records = Object.values(useAiStore.getState().insights).map(toRecord)
  const result = await commands.saveClipLibrary(records)
  if (result.status === 'error') {
    logger.warn('Failed to save clip library', { error: result.error })
  }
}

/** Save soon. Several changes in a row become one write. */
export function scheduleSave(): void {
  if (!loaded) return
  clearTimeout(timer)
  timer = setTimeout(() => void saveLibrary(), SAVE_DELAY_MS)
}

/** Learn where the user sent a clip, or unlearn it with null after an undo. */
export function recordDestination(
  clip: VideoClip,
  action: SwipeAction | null
): void {
  useAiStore
    .getState()
    .setDestination(clipKey(clip), action && destinationKey(action))
  scheduleSave()
}

export function forgetLearning(): void {
  useAiStore.getState().forgetDestinations()
  scheduleSave()
}
