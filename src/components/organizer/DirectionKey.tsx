import type { SwipeDirection } from '@/lib/organizer/config'
import { cn } from '@/lib/utils'
import { DIRECTION_ICONS } from './direction-icons'

interface DirectionKeyProps {
  direction: SwipeDirection
  active?: boolean
  className?: string
}

/** Arrow key in the colour of its destination. Needs `--tone` from a parent. */
export function DirectionKey({
  direction,
  active = false,
  className,
}: DirectionKeyProps) {
  const Icon = DIRECTION_ICONS[direction]
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-7 shrink-0 items-center justify-center rounded-md transition-colors duration-150',
        active ? 'bg-(--tone) text-background' : 'bg-(--tone)/16 text-(--tone)',
        className
      )}
    >
      <Icon className="size-4" strokeWidth={2.25} />
    </span>
  )
}
