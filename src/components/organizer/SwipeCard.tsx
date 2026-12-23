import { useTranslation } from 'react-i18next'
import type { SwipeDirection } from '@/lib/organizer/config'
import { destinationLabel, toneStyle } from '@/lib/organizer/destinations'
import type { SwipeConfig } from '@/lib/tauri-bindings'
import type { OrganizerGestures } from '@/hooks/useOrganizerGestures'
import { cn } from '@/lib/utils'

interface SwipeCardProps {
  children: React.ReactNode
  swipe: SwipeConfig
  gestures: OrganizerGestures
  /** Direction the card is flying out in, once a decision is made. */
  leaving: SwipeDirection | null
}

const EXIT_TRANSFORM: Record<SwipeDirection, string> = {
  left: 'translate(-60vw, 0) rotate(-6deg)',
  right: 'translate(60vw, 0) rotate(6deg)',
  up: 'translate(0, -60vh)',
  down: 'translate(0, 60vh)',
}

/** The label trails the movement, so it stays in view as the card leaves. */
const LABEL_POSITION: Record<SwipeDirection, string> = {
  left: 'right-4 top-1/2 -translate-y-1/2',
  right: 'left-4 top-1/2 -translate-y-1/2',
  up: 'bottom-4 left-1/2 -translate-x-1/2',
  down: 'top-4 left-1/2 -translate-x-1/2',
}

/**
 * The picture you drag. While it moves it takes the colour and name of the
 * destination it is heading for. Letting go past the threshold sorts the clip.
 */
export function SwipeCard({
  children,
  swipe,
  gestures,
  leaving,
}: SwipeCardProps) {
  const { t } = useTranslation()
  const { offset, isDragging, progress, bind } = gestures
  const heading = leaving ?? gestures.aim
  const strength = leaving ? 1 : progress
  const armed = strength >= 1

  return (
    <div
      {...(leaving ? {} : bind)}
      data-testid="swipe-card"
      className={cn(
        'relative size-full touch-none overflow-hidden rounded-lg bg-black shadow-[0_8px_28px_-12px_rgb(0_0_0/0.55)]',
        !isDragging &&
          'transition-[transform,opacity] duration-[180ms] ease-out'
      )}
      style={{
        transform: leaving
          ? EXIT_TRANSFORM[leaving]
          : `translate(${offset.x}px, ${offset.y}px) rotate(${offset.x * 0.015}deg)`,
        opacity: leaving ? 0 : 1,
      }}
    >
      {children}
      {heading && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ ...toneStyle(swipe[heading], swipe), opacity: strength }}
        >
          <div className="absolute inset-0 rounded-lg border-4 border-(--tone)" />
          <span
            className={cn(
              'absolute max-w-[80%] truncate rounded-md px-4 py-2 text-lg font-semibold',
              LABEL_POSITION[heading],
              armed
                ? 'bg-(--tone) text-background'
                : 'bg-background text-(--tone)'
            )}
          >
            {destinationLabel(swipe[heading], t)}
          </span>
        </div>
      )}
    </div>
  )
}
