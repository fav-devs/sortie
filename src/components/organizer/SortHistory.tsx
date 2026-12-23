import { useTranslation } from 'react-i18next'
import { Undo2 } from 'lucide-react'
import { destinationLabel, toneStyle } from '@/lib/organizer/destinations'
import { undoDecision } from '@/lib/organizer/session'
import { useOrganizerConfig } from '@/services/organizer-config'
import { useOrganizerStore } from '@/store/organizer-store'
import { PaneHeader } from './PaneHeader'
import { ToolButton } from './ToolButton'

/** Sorted clips, newest first. Any of them can go back to the queue. */
export function SortHistory() {
  const { t } = useTranslation()
  const { swipe } = useOrganizerConfig()
  const undoStack = useOrganizerStore(state => state.undoStack)

  return (
    <section className="flex min-h-0 flex-1 flex-col border-t">
      <PaneHeader title={t('organizer.history.title')} />
      {undoStack.length === 0 ? (
        <p className="px-3.5 text-xs text-muted-foreground">
          {t('organizer.history.empty')}
        </p>
      ) : (
        <ul className="flex-1 overflow-y-auto px-2 pb-2">
          {undoStack
            .map((entry, index) => (
              <li
                key={entry.clip.id}
                style={toneStyle(entry.action, swipe)}
                className="group flex items-center gap-2.5 rounded-md py-1 ps-1.5 hover:bg-foreground/5 [contain-intrinsic-height:44px] [content-visibility:auto]"
              >
                <span
                  aria-hidden
                  className="h-7 w-1 shrink-0 rounded-full bg-(--tone)"
                />
                <span className="min-w-0 flex-1 text-xs">
                  <span
                    dir="ltr"
                    title={entry.clip.filename}
                    className="block truncate font-medium rtl:text-end"
                  >
                    {entry.clip.filename}
                  </span>
                  <span className="block truncate text-(--tone)">
                    {destinationLabel(entry.action, t)}
                  </span>
                </span>
                <ToolButton
                  label={t('organizer.history.putBack', {
                    filename: entry.clip.filename,
                  })}
                  onClick={() => void undoDecision(index)}
                  className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                >
                  <Undo2 />
                </ToolButton>
              </li>
            ))
            .reverse()}
        </ul>
      )}
    </section>
  )
}
