import { useTranslation } from 'react-i18next'
import { CornerDownLeft } from 'lucide-react'
import { SWIPE_DIRECTIONS, type SwipeDirection } from '@/lib/organizer/config'
import {
  destinationKey,
  destinationLabel,
  tallyDestinations,
  toneStyle,
} from '@/lib/organizer/destinations'
import type { SwipeConfig } from '@/lib/tauri-bindings'
import { cn } from '@/lib/utils'
import { useOrganizerStore } from '@/store/organizer-store'
import { DirectionKey } from './DirectionKey'

interface DestinationDockProps {
  swipe: SwipeConfig
  /** Direction being swiped or carried out right now. */
  active: SwipeDirection | null
  /** Direction the app would pick for this clip. Enter accepts it. */
  suggested: SwipeDirection | null
  onSort: (direction: SwipeDirection) => void
}

/** The four destinations, in the order of the arrow keys on a keyboard. */
export function DestinationDock({
  swipe,
  active,
  suggested,
  onSort,
}: DestinationDockProps) {
  const { t } = useTranslation()
  const undoStack = useOrganizerStore(state => state.undoStack)
  const tallies = tallyDestinations(undoStack)

  return (
    <div dir="ltr" className="grid shrink-0 grid-cols-4 gap-2">
      {SWIPE_DIRECTIONS.map(direction => {
        const action = swipe[direction]
        const label = destinationLabel(action, t)
        const count =
          tallies.find(tally => tally.key === destinationKey(action))?.count ??
          0
        const isActive = active === direction
        const isSuggested = suggested === direction && !active
        return (
          <button
            key={direction}
            type="button"
            title={action.type === 'Move' ? action.target : undefined}
            onMouseDown={event => event.preventDefault()}
            onClick={() => onSort(direction)}
            style={toneStyle(action, swipe)}
            className={cn(
              'flex h-14 min-w-0 items-center gap-2.5 rounded-lg border bg-card px-3 text-start transition-colors duration-150 hover:border-(--tone)/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:bg-(--tone)/12',
              isActive && 'border-(--tone) bg-(--tone)/12',
              isSuggested && 'border-(--tone)/70 ring-1 ring-(--tone)/70'
            )}
          >
            <DirectionKey direction={direction} active={isActive} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm leading-tight font-semibold">
                {label}
              </span>
              <span className="block truncate text-xs text-muted-foreground tabular-nums">
                {isSuggested
                  ? t('ai.suggestion.label')
                  : t('organizer.clipCount', { count })}
              </span>
            </span>
            {isSuggested && (
              <CornerDownLeft
                aria-hidden
                className="size-4 shrink-0 text-(--tone)"
              />
            )}
          </button>
        )
      })}
    </div>
  )
}
