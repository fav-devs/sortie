import { useTranslation } from 'react-i18next'
import type { SwipeDirection } from '@/lib/organizer/config'
import { destinationLabel, toneStyle } from '@/lib/organizer/destinations'
import type { SwipeConfig } from '@/lib/tauri-bindings'
import { cn } from '@/lib/utils'
import { DirectionKey } from './DirectionKey'

interface DestinationMapProps {
  swipe: SwipeConfig
}

const PLACEMENT: Record<SwipeDirection, string> = {
  up: 'col-start-2 row-start-1 flex-col-reverse',
  left: 'col-start-1 row-start-2 flex-row-reverse justify-self-end',
  right: 'col-start-3 row-start-2 justify-self-start',
  down: 'col-start-2 row-start-3 flex-col',
}

/** Where each arrow key sends a clip, laid out around an empty frame. */
export function DestinationMap({ swipe }: DestinationMapProps) {
  const { t } = useTranslation()

  return (
    <div
      dir="ltr"
      className="grid grid-cols-[minmax(0,1fr)_11rem_minmax(0,1fr)] grid-rows-[auto_auto_auto] items-center gap-3"
    >
      <div className="col-start-2 row-start-2 flex aspect-video items-center justify-center rounded-lg bg-foreground/8 text-xs text-muted-foreground">
        {t('organizer.start.clip')}
      </div>
      {(Object.keys(PLACEMENT) as SwipeDirection[]).map(direction => (
        <div
          key={direction}
          style={toneStyle(swipe[direction], swipe)}
          className={cn(
            'flex max-w-full min-w-0 items-center gap-2',
            PLACEMENT[direction]
          )}
        >
          <DirectionKey direction={direction} />
          <span className="max-w-full truncate text-sm font-semibold">
            {destinationLabel(swipe[direction], t)}
          </span>
        </div>
      ))}
    </div>
  )
}
