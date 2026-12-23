import { useEffect } from 'react'
import type { SwipeDirection } from '@/lib/organizer/config'

interface UseOrganizerKeyboardOptions {
  onSwipeDirection: (direction: SwipeDirection) => void
  onAcceptSuggestion: () => void
  onTogglePlayPause: () => void
  onSeekBy: (seconds: number) => void
  onStepFrame: (step: 1 | -1) => void
  onToggleMuted: () => void
  onSetPlaybackRate: (rate: number) => void
  onUndo: () => void
  onOpenFolder: () => void
  onOpenSettings: () => void
  onToggleShortcutsHelp: () => void
}

/** Playback speeds in the order of the number keys 1 to 5. */
export const PLAYBACK_RATES = [0.25, 0.5, 1, 1.5, 2] as const

const SEEK_SECONDS = 5

const ARROWS: Record<string, SwipeDirection> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}

const OPEN_LAYER = ['dialog', 'alertdialog', 'menu', 'listbox']
  .map(role => `[role="${role}"][data-state="open"]`)
  .join(',')

function isEditableTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    target.closest('input, textarea, select, [contenteditable="true"]') !== null
  )
}

/** A focused button keeps its own Space and Enter behaviour. */
function isButton(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('button, a') !== null
}

/**
 * Keyboard control for sorting. Arrow keys move files on disk, so they are
 * ignored while a dialog or menu is open, while typing, when held down, and
 * when combined with a modifier.
 */
export function useOrganizerKeyboard(options: UseOrganizerKeyboardOptions) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isEditableTarget(event.target)) return

      const run = (action: () => void) => {
        event.preventDefault()
        action()
      }
      const { key } = event
      const lowerKey = key.toLowerCase()

      const layer = document.querySelector(OPEN_LAYER)
      if (key === '?') {
        // The help dialog closes with the key that opened it.
        if (!layer || layer.matches('[data-shortcuts-help]')) {
          run(options.onToggleShortcutsHelp)
        }
        return
      }
      if (layer || event.altKey) return

      if (event.metaKey || event.ctrlKey) {
        if (event.shiftKey || event.repeat) return
        if (lowerKey === 'z') run(options.onUndo)
        else if (lowerKey === 'o') run(options.onOpenFolder)
        else if (key === '.') run(options.onOpenSettings)
        return
      }

      const direction = ARROWS[key]
      if (direction) {
        run(() => {
          if (!event.repeat && !event.shiftKey) {
            options.onSwipeDirection(direction)
          }
        })
        return
      }

      const rate = PLAYBACK_RATES[Number(key) - 1]
      if (rate) {
        run(() => options.onSetPlaybackRate(rate))
        return
      }

      switch (lowerKey) {
        case 'enter':
          if (isButton(event.target)) return
          run(() => {
            if (!event.repeat && !event.shiftKey) options.onAcceptSuggestion()
          })
          break
        case ' ':
          if (isButton(event.target)) return
          run(() => {
            if (!event.repeat) options.onTogglePlayPause()
          })
          break
        case 'k':
          run(options.onTogglePlayPause)
          break
        case 'j':
          run(() => options.onSeekBy(-SEEK_SECONDS))
          break
        case 'l':
          run(() => options.onSeekBy(SEEK_SECONDS))
          break
        case ',':
          run(() => options.onStepFrame(-1))
          break
        case '.':
          run(() => options.onStepFrame(1))
          break
        case 'm':
          run(options.onToggleMuted)
          break
        case 'z':
          run(() => {
            if (!event.repeat) options.onUndo()
          })
          break
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [options])
}
