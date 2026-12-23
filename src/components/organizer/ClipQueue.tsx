import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { formatSize } from '@/lib/organizer/format'
import { cn } from '@/lib/utils'
import { useOrganizerStore } from '@/store/organizer-store'
import { ClipThumbnail } from './ClipThumbnail'
import { PaneHeader } from './PaneHeader'

/** Clips still to sort. Choosing one brings it to the stage. */
export function ClipQueue() {
  const { t, i18n } = useTranslation()
  const clips = useOrganizerStore(state => state.clips)
  const currentIndex = useOrganizerStore(state => state.currentIndex)
  const selectClip = useOrganizerStore(state => state.selectClip)
  const currentRef = useRef<HTMLButtonElement>(null)
  const currentId = clips[currentIndex]?.id

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'nearest' })
  }, [currentId])

  return (
    <div className="flex h-full flex-col">
      <PaneHeader title={t('organizer.queue.title')}>
        <span className="text-xs text-muted-foreground tabular-nums">
          {t('organizer.queue.left', { count: clips.length })}
        </span>
      </PaneHeader>
      <ul className="flex-1 overflow-y-auto px-2 pb-2">
        {clips.map((clip, index) => {
          const isCurrent = index === currentIndex
          return (
            <li key={clip.id}>
              <button
                ref={isCurrent ? currentRef : undefined}
                type="button"
                aria-current={isCurrent || undefined}
                title={clip.filename}
                onMouseDown={event => event.preventDefault()}
                onClick={() => selectClip(index)}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-md p-1.5 text-start hover:bg-foreground/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                  isCurrent && 'bg-foreground/10 hover:bg-foreground/10'
                )}
              >
                <ClipThumbnail path={clip.path} />
                <span className="min-w-0 flex-1">
                  <span
                    dir="ltr"
                    className={cn(
                      'block truncate text-xs rtl:text-end',
                      isCurrent ? 'font-semibold' : 'font-medium'
                    )}
                  >
                    {clip.filename}
                  </span>
                  <span className="block text-xs text-muted-foreground tabular-nums">
                    {formatSize(clip.size, i18n.language)}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
