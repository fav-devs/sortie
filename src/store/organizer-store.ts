import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import type { SwipeAction, VideoClip } from '@/lib/tauri-bindings'
import type { SwipeDirection } from '@/lib/organizer/config'

export interface UndoEntry {
  clip: VideoClip
  action: SwipeAction
  originalPath: string
  currentPath: string
  removedIndex: number
}

/** Facts read from the video itself once it has loaded. */
export interface ClipMedia {
  clipId: string
  duration: number
  width: number
  height: number
}

interface OrganizerState {
  clips: VideoClip[]
  currentIndex: number
  processedCount: number
  /** Every sorted clip in this session, oldest first. */
  undoStack: UndoEntry[]
  sourceDir: string | null
  isLoading: boolean
  /** Direction the current clip is leaving in while its file moves. */
  leaving: SwipeDirection | null
  media: ClipMedia | null

  playbackRate: number
  volume: number
  muted: boolean
  loop: boolean

  setClips: (clips: VideoClip[]) => void
  setSourceDir: (path: string) => void
  setLoading: (loading: boolean) => void
  setLeaving: (direction: SwipeDirection | null) => void
  setMedia: (media: ClipMedia) => void
  selectClip: (index: number) => void
  /** Take a sorted clip out of the queue: the current one, or `clipId`. */
  applyDecision: (
    action: SwipeAction,
    currentPath: string,
    clipId?: string
  ) => UndoEntry | null
  undo: (index?: number) => UndoEntry | null
  reviewSkipped: () => void
  setPlaybackRate: (rate: number) => void
  setVolume: (volume: number) => void
  toggleMuted: () => void
  toggleLoop: () => void
  reset: () => void
}

const EMPTY_SESSION = {
  clips: [],
  currentIndex: 0,
  processedCount: 0,
  undoStack: [],
  leaving: null,
  media: null,
}

/** Copy of `list` with `remove` items at `index` replaced by `items`. */
function spliced<T>(list: T[], index: number, remove: number, ...items: T[]) {
  return [...list.slice(0, index), ...items, ...list.slice(index + remove)]
}

export const useOrganizerStore = create<OrganizerState>()(
  devtools(
    (set, get) => ({
      ...EMPTY_SESSION,
      sourceDir: null,
      isLoading: false,
      playbackRate: 1,
      volume: 1,
      muted: false,
      loop: false,

      setClips: clips =>
        set({ ...EMPTY_SESSION, clips }, undefined, 'setClips'),

      setSourceDir: path => set({ sourceDir: path }, undefined, 'setSourceDir'),

      setLoading: loading =>
        set({ isLoading: loading }, undefined, 'setLoading'),

      setLeaving: direction =>
        set({ leaving: direction }, undefined, 'setLeaving'),

      setMedia: media => set({ media }, undefined, 'setMedia'),

      selectClip: index =>
        set(
          state =>
            // While a file is moving, the current clip must stay the current clip.
            state.leaving || !state.clips[index] ? {} : { currentIndex: index },
          undefined,
          'selectClip'
        ),

      applyDecision: (action, currentPath, clipId) => {
        const { clips, currentIndex } = get()
        const index = clipId
          ? clips.findIndex(c => c.id === clipId)
          : currentIndex
        const clip = clips[index]
        if (!clip) return null

        const entry: UndoEntry = {
          clip,
          action,
          originalPath: clip.path,
          currentPath,
          removedIndex: index,
        }

        set(
          prev => {
            const nextClips = spliced(prev.clips, index, 1)
            // The clip on stage stays there when an earlier one is removed.
            const nextIndex =
              index < currentIndex ? currentIndex - 1 : currentIndex
            return {
              clips: nextClips,
              // After the last clip in the list, go back to any earlier ones.
              currentIndex: nextIndex < nextClips.length ? nextIndex : 0,
              processedCount: prev.processedCount + 1,
              undoStack: [...prev.undoStack, entry],
              leaving: null,
            }
          },
          undefined,
          'applyDecision'
        )
        return entry
      },

      undo: index => {
        const { undoStack } = get()
        const at = index ?? undoStack.length - 1
        const entry = undoStack[at]
        if (!entry) return null

        set(
          prev => {
            const insertAt = Math.min(entry.removedIndex, prev.clips.length)
            return {
              clips: spliced(prev.clips, insertAt, 0, entry.clip),
              currentIndex: insertAt,
              processedCount: Math.max(prev.processedCount - 1, 0),
              undoStack: spliced(prev.undoStack, at, 1),
            }
          },
          undefined,
          'undo'
        )
        return entry
      },

      reviewSkipped: () =>
        set(
          prev => {
            const skipped = prev.undoStack.filter(e => e.action.type === 'Skip')
            const sorted = prev.undoStack.filter(e => e.action.type !== 'Skip')
            return {
              clips: [...prev.clips, ...skipped.map(e => e.clip)],
              currentIndex: 0,
              processedCount: sorted.length,
              undoStack: sorted,
            }
          },
          undefined,
          'reviewSkipped'
        ),

      setPlaybackRate: rate =>
        set({ playbackRate: rate }, undefined, 'setPlaybackRate'),

      setVolume: volume =>
        set({ volume, muted: volume === 0 }, undefined, 'setVolume'),

      toggleMuted: () =>
        set(
          state => ({
            muted: !state.muted,
            // Unmuting at zero volume would still be silent.
            volume: state.muted && state.volume === 0 ? 0.5 : state.volume,
          }),
          undefined,
          'toggleMuted'
        ),

      toggleLoop: () =>
        set(state => ({ loop: !state.loop }), undefined, 'toggleLoop'),

      reset: () =>
        set({ ...EMPTY_SESSION, sourceDir: null }, undefined, 'reset'),
    }),
    { name: 'organizer-store' }
  )
)
