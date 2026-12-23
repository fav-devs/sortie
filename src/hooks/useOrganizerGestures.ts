import { useRef, useState } from 'react'
import type { SwipeDirection } from '@/lib/organizer/config'

export interface GestureOffset {
  x: number
  y: number
}

interface UseOrganizerGesturesOptions {
  /** Distance in pixels that commits a swipe. */
  threshold?: number
  onSwipe: (direction: SwipeDirection) => void
  /** Pointer went down and up without a drag. */
  onTap: () => void
}

/** Movement below this still counts as a tap. */
const TAP_SLOP = 5
/** Distance at which the card starts to show where it is heading. */
const AIM_DISTANCE = 24

const CENTER: GestureOffset = { x: 0, y: 0 }

function directionOf({ x, y }: GestureOffset): SwipeDirection {
  if (Math.abs(x) >= Math.abs(y)) return x > 0 ? 'right' : 'left'
  return y > 0 ? 'down' : 'up'
}

export function useOrganizerGestures({
  threshold = 100,
  onSwipe,
  onTap,
}: UseOrganizerGesturesOptions) {
  const startRef = useRef<{ id: number; x: number; y: number } | null>(null)
  const [offset, setOffset] = useState<GestureOffset>(CENTER)
  const [isDragging, setIsDragging] = useState(false)

  const stop = () => {
    startRef.current = null
    setIsDragging(false)
    setOffset(CENTER)
  }

  const offsetFrom = (event: React.PointerEvent): GestureOffset | null => {
    const start = startRef.current
    if (start?.id !== event.pointerId) return null
    return { x: event.clientX - start.x, y: event.clientY - start.y }
  }

  const bind = {
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
      if (!event.isPrimary || event.button !== 0) return
      startRef.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
      }
      setIsDragging(true)
      event.currentTarget.setPointerCapture(event.pointerId)
    },
    onPointerMove: (event: React.PointerEvent<HTMLElement>) => {
      const next = offsetFrom(event)
      if (next) setOffset(next)
    },
    onPointerUp: (event: React.PointerEvent<HTMLElement>) => {
      const end = offsetFrom(event)
      if (!end) return
      stop()
      const distance = Math.hypot(end.x, end.y)
      if (distance >= threshold) onSwipe(directionOf(end))
      else if (distance < TAP_SLOP) onTap()
    },
    // The system took the pointer away. That is not a decision, so go back.
    onPointerCancel: (event: React.PointerEvent<HTMLElement>) => {
      if (offsetFrom(event)) stop()
    },
  }

  const distance = Math.hypot(offset.x, offset.y)

  return {
    offset,
    isDragging,
    /** Where the card is heading, or null while it is close to the centre. */
    aim: distance >= AIM_DISTANCE ? directionOf(offset) : null,
    /** 0 at the centre, 1 when letting go will sort the clip. */
    progress: Math.min(distance / threshold, 1),
    bind,
  }
}

export type OrganizerGestures = ReturnType<typeof useOrganizerGestures>
