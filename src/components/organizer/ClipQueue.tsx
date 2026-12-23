import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ListChecks, TriangleAlert } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { clipKey, matchesSearch } from '@/lib/ai/insight'
import { formatSize } from '@/lib/organizer/format'
import { cn } from '@/lib/utils'
import { useAiStore } from '@/store/ai-store'
import { useOrganizerStore } from '@/store/organizer-store'
import { useUIStore } from '@/store/ui-store'
import { ClipThumbnail } from './ClipThumbnail'
import { PaneHeader } from './PaneHeader'
import { ToolButton } from './ToolButton'

/** Clips still to sort. Choosing one brings it to the stage. */
export function ClipQueue() {
  const { t, i18n } = useTranslation()
  const clips = useOrganizerStore(state => state.clips)
  const currentIndex = useOrganizerStore(state => state.currentIndex)
  const selectClip = useOrganizerStore(state => state.selectClip)
  const isAnalysing = useAiStore(state => state.status === 'ready')
  const insights = useAiStore(state => state.insights)
  const setBatchSortOpen = useUIStore(state => state.setBatchSortOpen)
  const [search, setSearch] = useState('')
  const currentRef = useRef<HTMLButtonElement>(null)
  const currentId = clips[currentIndex]?.id

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'nearest' })
  }, [currentId])

  const rows = clips.map((clip, index) => ({
    clip,
    index,
    insight: isAnalysing ? insights[clipKey(clip)] : undefined,
  }))
  const seen = rows.filter(row => row.insight).length
  const visible = rows.filter(({ clip, insight }) =>
    matchesSearch(search, clip.filename, insight)
  )

  return (
    <div className="flex h-full flex-col">
      <PaneHeader title={t('organizer.queue.title')}>
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground tabular-nums">
            {t('organizer.queue.left', { count: clips.length })}
          </span>
          {isAnalysing && (
            <ToolButton
              label={t('ai.batch.open')}
              onClick={() => setBatchSortOpen(true)}
              className="-me-1.5"
            >
              <ListChecks />
            </ToolButton>
          )}
        </div>
      </PaneHeader>
      <div className="px-2 pb-2">
        <Input
          type="search"
          value={search}
          aria-label={t(isAnalysing ? 'ai.search' : 'organizer.queue.search')}
          placeholder={t(isAnalysing ? 'ai.search' : 'organizer.queue.search')}
          onChange={event => setSearch(event.target.value)}
          onKeyDown={event => {
            // Give the arrow keys back to sorting.
            if (event.key === 'Escape' || event.key === 'Enter') {
              if (event.key === 'Escape') setSearch('')
              event.preventDefault()
              event.currentTarget.blur()
            }
          }}
          className="h-8 text-xs md:text-xs"
        />
        {isAnalysing && seen < clips.length && (
          <p className="px-1.5 pt-1.5 text-xs text-muted-foreground tabular-nums">
            {t('ai.progress', { done: seen, total: clips.length })}
          </p>
        )}
      </div>
      {visible.length === 0 && clips.length > 0 && (
        <p className="px-3.5 text-xs text-muted-foreground">
          {t('organizer.queue.noMatch')}
        </p>
      )}
      <ul className="flex-1 overflow-y-auto px-2 pb-2">
        {visible.map(({ clip, index, insight }) => {
          const isCurrent = index === currentIndex
          const flaws = insight?.flaws.map(flaw => t(`ai.flaw.${flaw.id}`))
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
                  <span className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                    {flaws?.length ? (
                      <>
                        <TriangleAlert
                          aria-hidden
                          className="size-3 shrink-0 text-(--flag)"
                        />
                        <span className="truncate">{flaws.join(', ')}</span>
                      </>
                    ) : (
                      formatSize(clip.size, i18n.language)
                    )}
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
