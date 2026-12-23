import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import {
  destinationLabel,
  folderName,
  tallyDestinations,
  toneStyle,
} from '@/lib/organizer/destinations'
import { formatSize } from '@/lib/organizer/format'
import { pickFolder, revealFile, undoDecision } from '@/lib/organizer/session'
import { useOrganizerConfig } from '@/services/organizer-config'
import { useOrganizerStore } from '@/store/organizer-store'

/** Every clip has a destination: what went where, and what to do next. */
export function SessionComplete() {
  const { t, i18n } = useTranslation()
  const { swipe } = useOrganizerConfig()
  const undoStack = useOrganizerStore(state => state.undoStack)
  const sourceDir = useOrganizerStore(state => state.sourceDir)
  const reviewSkipped = useOrganizerStore(state => state.reviewSkipped)
  const tallies = tallyDestinations(undoStack).sort((a, b) => b.count - a.count)
  const skipped =
    tallies.find(tally => tally.action.type === 'Skip')?.count ?? 0

  return (
    <div className="flex h-full items-center justify-center overflow-y-auto bg-stage p-10">
      <div className="flex w-full max-w-lg flex-col gap-7">
        <h1 className="text-3xl leading-tight font-semibold text-balance">
          {t('organizer.complete.title', {
            folder: folderName(sourceDir ?? ''),
          })}
        </h1>

        <ul className="divide-y rounded-lg border bg-card">
          {tallies.map(({ key, action, count, bytes, lastPath }) => (
            <li
              key={key}
              style={toneStyle(action, swipe)}
              className="flex items-center gap-3 py-2.5 ps-4 pe-2.5"
            >
              <span
                aria-hidden
                className="h-8 w-1 shrink-0 rounded-full bg-(--tone)"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  {destinationLabel(action, t)}
                </span>
                <span className="block text-xs text-muted-foreground tabular-nums">
                  {t('organizer.clipCount', { count })},{' '}
                  {formatSize(bytes, i18n.language)}
                </span>
              </span>
              {action.type === 'Skip' ? (
                <Button variant="ghost" size="sm" onClick={reviewSkipped}>
                  {t('organizer.complete.review')}
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void revealFile(lastPath)}
                >
                  {t('organizer.complete.show')}
                </Button>
              )}
            </li>
          ))}
        </ul>

        {skipped > 0 && (
          <p className="-mt-4 text-xs text-muted-foreground">
            {t('organizer.complete.skippedHint')}
          </p>
        )}

        <div className="flex gap-2">
          <Button onClick={() => void pickFolder()}>
            {t('organizer.complete.another')}
          </Button>
          <Button variant="outline" onClick={() => void undoDecision()}>
            {t('organizer.undo.label')}
          </Button>
        </div>
      </div>
    </div>
  )
}
