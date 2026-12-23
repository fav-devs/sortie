import { useTranslation } from 'react-i18next'
import { clipKey } from '@/lib/ai/insight'
import { takesOf } from '@/lib/ai/similar'
import { cn } from '@/lib/utils'
import { useAiStore } from '@/store/ai-store'
import { useOrganizerStore } from '@/store/organizer-store'
import { ClipThumbnail } from './ClipThumbnail'

/** Other takes of the shot on stage that are still in the queue. */
export function SimilarTakes() {
  const { t } = useTranslation()
  const clips = useOrganizerStore(state => state.clips)
  const currentIndex = useOrganizerStore(state => state.currentIndex)
  const selectClip = useOrganizerStore(state => state.selectClip)
  const insights = useAiStore(state => state.insights)

  const known = clips.flatMap((clip, index) => {
    const insight = insights[clipKey(clip)]
    return insight ? [{ item: { clip, index }, insight }] : []
  })
  const takes = takesOf(
    known.find(take => take.item.index === currentIndex),
    known
  )
  if (takes.length === 0) return null

  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="font-semibold">
        {t('ai.takes.title', { count: takes.length })}
      </h3>
      <ul className="-mx-1.5 max-h-40 overflow-y-auto">
        {takes.map(({ item: { clip, index } }, rank) => (
          <li key={clip.id}>
            <button
              type="button"
              aria-current={index === currentIndex || undefined}
              onMouseDown={event => event.preventDefault()}
              onClick={() => selectClip(index)}
              className={cn(
                'flex w-full items-center gap-2 rounded-md p-1.5 text-start hover:bg-foreground/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                index === currentIndex && 'bg-foreground/10'
              )}
            >
              <ClipThumbnail path={clip.path} />
              <span className="min-w-0">
                <span
                  dir="ltr"
                  className="block truncate font-medium rtl:text-end"
                >
                  {clip.filename}
                </span>
                {rank === 0 && (
                  <span className="block text-muted-foreground">
                    {t('ai.takes.best')}
                  </span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
