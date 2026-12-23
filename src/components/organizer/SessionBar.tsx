import { useTranslation } from 'react-i18next'
import { tallyDestinations, toneStyle } from '@/lib/organizer/destinations'
import { useOrganizerConfig } from '@/services/organizer-config'
import { useOrganizerStore } from '@/store/organizer-store'

/** Progress through the folder. Each destination fills its share in its colour. */
export function SessionBar() {
  const { t } = useTranslation()
  const { swipe } = useOrganizerConfig()
  const undoStack = useOrganizerStore(state => state.undoStack)
  const remaining = useOrganizerStore(state => state.clips.length)
  const done = undoStack.length

  return (
    <div
      role="progressbar"
      aria-label={t('organizer.progress.label')}
      aria-valuemin={0}
      aria-valuemax={done + remaining}
      aria-valuenow={done}
      className="flex h-1 w-full shrink-0 gap-px bg-foreground/10"
    >
      {tallyDestinations(undoStack).map(({ key, action, count }) => (
        <div
          key={key}
          style={{ ...toneStyle(action, swipe), flexGrow: count }}
          className="basis-0 bg-(--tone) transition-[flex-grow] duration-300 ease-out"
        />
      ))}
      <div
        style={{ flexGrow: remaining }}
        className="basis-0 transition-[flex-grow] duration-300 ease-out"
      />
    </div>
  )
}
