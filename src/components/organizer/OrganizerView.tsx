import { useRef } from 'react'
import { useClipAnalysis } from '@/hooks/useClipAnalysis'
import { useSuggestion } from '@/hooks/useClipInsight'
import { useOrganizerGestures } from '@/hooks/useOrganizerGestures'
import { useOrganizerKeyboard } from '@/hooks/useOrganizerKeyboard'
import type { SwipeDirection } from '@/lib/organizer/config'
import {
  pickFolder,
  sortCurrentClip,
  undoDecision,
} from '@/lib/organizer/session'
import { useOrganizerConfig } from '@/services/organizer-config'
import { useOrganizerStore } from '@/store/organizer-store'
import { useUIStore } from '@/store/ui-store'
import { BatchSort } from './BatchSort'
import { ClipPreload } from './ClipPreload'
import { ClipStage, type ClipPlayer } from './ClipStage'
import { DestinationDock } from './DestinationDock'
import { KeyboardShortcutsHelp } from './KeyboardShortcutsHelp'
import { OrganizerSettings } from './OrganizerSettings'
import { SessionComplete } from './SessionComplete'
import { StartScreen } from './StartScreen'

export function OrganizerView() {
  const playerRef = useRef<ClipPlayer>(null)
  const { swipe } = useOrganizerConfig()
  const clip = useOrganizerStore(state => state.clips[state.currentIndex])
  const hasSorted = useOrganizerStore(state => state.undoStack.length > 0)
  const leaving = useOrganizerStore(state => state.leaving)

  const suggestion = useSuggestion(clip)
  useClipAnalysis()

  const sort = (direction: SwipeDirection) => void sortCurrentClip(direction)

  const gestures = useOrganizerGestures({
    onSwipe: sort,
    onTap: () => playerRef.current?.toggle(),
  })

  useOrganizerKeyboard({
    onSwipeDirection: sort,
    onAcceptSuggestion: () => {
      if (suggestion) sort(suggestion.direction)
    },
    onTogglePlayPause: () => playerRef.current?.toggle(),
    onSeekBy: seconds => playerRef.current?.seekBy(seconds),
    onStepFrame: step => playerRef.current?.stepFrame(step),
    onToggleMuted: () => useOrganizerStore.getState().toggleMuted(),
    onSetPlaybackRate: rate =>
      useOrganizerStore.getState().setPlaybackRate(rate),
    onUndo: () => void undoDecision(),
    onOpenFolder: () => void pickFolder(),
    onOpenSettings: () => useUIStore.getState().setOrganizerSettingsOpen(true),
    onToggleShortcutsHelp: () =>
      useUIStore.getState().toggleOrganizerShortcutsHelp(),
  })

  return (
    <>
      {clip ? (
        <div className="flex h-full flex-col items-center gap-4 overflow-hidden bg-stage p-4">
          <ClipStage
            key={clip.id}
            ref={playerRef}
            clip={clip}
            swipe={swipe}
            gestures={gestures}
          />
          <div className="w-full">
            <DestinationDock
              swipe={swipe}
              active={leaving ?? gestures.aim}
              suggested={suggestion?.direction ?? null}
              onSort={sort}
            />
          </div>
          <ClipPreload />
        </div>
      ) : hasSorted ? (
        <SessionComplete />
      ) : (
        <StartScreen />
      )}
      <OrganizerSettings />
      <BatchSort />
      <KeyboardShortcutsHelp />
    </>
  )
}
