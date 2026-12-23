import type { OrganizerConfig, SwipeConfig } from '@/lib/tauri-bindings'

export type SwipeDirection = keyof SwipeConfig

/** Left to right on the keyboard, so the dock matches the arrow keys. */
export const SWIPE_DIRECTIONS: SwipeDirection[] = [
  'left',
  'up',
  'down',
  'right',
]

export const DEFAULT_ORGANIZER_CONFIG: OrganizerConfig = {
  swipe: {
    up: { type: 'Skip' },
    down: { type: 'Delete' },
    left: { type: 'Move', target: 'B-Roll' },
    right: { type: 'Move', target: 'A-Roll' },
  },
  recent_folders: [],
}
