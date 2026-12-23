import { useEffect, useRef, useState } from 'react'
import { convertFileSrc } from '@tauri-apps/api/core'
import { formatTime } from '@/lib/organizer/format'

interface ClipThumbnailProps {
  path: string
}

/**
 * First moments of a clip as a still, with its length. The video only loads
 * near the visible part of the list, so a folder of hundreds stays light.
 */
export function ClipThumbnail({ path }: ClipThumbnailProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [isNear, setIsNear] = useState(false)
  const [duration, setDuration] = useState<number | null>(null)

  useEffect(() => {
    if (!ref.current) return
    const observer = new IntersectionObserver(
      entries => setIsNear(entries.some(entry => entry.isIntersecting)),
      { rootMargin: '240px' }
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      className="relative h-9 w-16 shrink-0 overflow-hidden rounded bg-black"
    >
      {isNear && (
        <video
          // Skip the first frame, which is often black.
          src={`${convertFileSrc(path)}#t=0.5`}
          preload="metadata"
          muted
          playsInline
          tabIndex={-1}
          aria-hidden
          onLoadedMetadata={event => setDuration(event.currentTarget.duration)}
          className="size-full object-cover"
        />
      )}
      {duration !== null && (
        <span className="absolute end-0.5 bottom-0.5 rounded-xs bg-black/75 px-1 text-[11px] leading-4 font-medium text-white tabular-nums">
          {formatTime(duration)}
        </span>
      )}
    </div>
  )
}
