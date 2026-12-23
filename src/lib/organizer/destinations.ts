import type { TFunction } from 'i18next'
import type { CSSProperties } from 'react'
import type { SwipeAction, SwipeConfig } from '@/lib/tauri-bindings'
import type { UndoEntry } from '@/store/organizer-store'
import { SWIPE_DIRECTIONS } from './config'

/** Two actions with the same key put clips in the same place. */
export function destinationKey(action: SwipeAction): string {
  return action.type === 'Move' ? `Move:${action.target}` : action.type
}

/** Last segment of a path, for "/Volumes/CARD_A/104_PIER" → "104_PIER". */
export function folderName(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path
}

export function destinationLabel(action: SwipeAction, t: TFunction): string {
  if (action.type === 'Move') {
    return folderName(action.target) || t('organizer.action.noFolder')
  }
  return t(`organizer.action.${action.type}`)
}

/**
 * Trash is always red and Skip is always grey. A folder takes the colour of
 * its arrow key, so one colour means one destination everywhere in the app.
 */
function destinationTone(action: SwipeAction, swipe: SwipeConfig): string {
  if (action.type === 'Delete') return 'trash'
  if (action.type === 'Skip') return 'skip'
  const key = destinationKey(action)
  return SWIPE_DIRECTIONS.find(d => destinationKey(swipe[d]) === key) ?? 'other'
}

/** Sets `--tone` for children that use `bg-(--tone)`, `text-(--tone)`, etc. */
export function toneStyle(
  action: SwipeAction,
  swipe: SwipeConfig
): CSSProperties {
  return {
    '--tone': `var(--tone-${destinationTone(action, swipe)})`,
  } as CSSProperties
}

export interface DestinationTally {
  key: string
  action: SwipeAction
  count: number
  bytes: number
  /** Where the most recent clip ended up, used to reveal the folder. */
  lastPath: string
}

/** Group sorted clips by destination, in the order each was first used. */
export function tallyDestinations(entries: UndoEntry[]): DestinationTally[] {
  const tallies = new Map<string, DestinationTally>()
  for (const entry of entries) {
    const key = destinationKey(entry.action)
    const tally = tallies.get(key)
    if (tally) {
      tally.count += 1
      tally.bytes += entry.clip.size
      tally.lastPath = entry.currentPath
    } else {
      tallies.set(key, {
        key,
        action: entry.action,
        count: 1,
        bytes: entry.clip.size,
        lastPath: entry.currentPath,
      })
    }
  }
  return [...tallies.values()]
}
