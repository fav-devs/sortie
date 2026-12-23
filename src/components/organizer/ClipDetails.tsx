import { useTranslation } from 'react-i18next'
import { FolderSearch } from 'lucide-react'
import { formatSize, formatTime } from '@/lib/organizer/format'
import { revealFile } from '@/lib/organizer/session'
import { useOrganizerStore } from '@/store/organizer-store'
import { PaneHeader } from './PaneHeader'
import { ToolButton } from './ToolButton'

export function ClipDetails() {
  const { t, i18n } = useTranslation()
  const clip = useOrganizerStore(state => state.clips[state.currentIndex])
  const media = useOrganizerStore(state => state.media)
  if (!clip) return null

  const loaded = media?.clipId === clip.id ? media : null
  const rows = [
    [t('organizer.details.length'), loaded ? formatTime(loaded.duration) : '–'],
    [
      t('organizer.details.frame'),
      loaded?.height ? `${loaded.width} × ${loaded.height}` : '–',
    ],
    [t('organizer.details.size'), formatSize(clip.size, i18n.language)],
    [t('organizer.details.format'), clip.format.toUpperCase()],
  ]

  return (
    <section>
      <PaneHeader title={t('organizer.details.title')}>
        <ToolButton
          label={t('organizer.reveal')}
          onClick={() => void revealFile(clip.path)}
          className="-me-1.5"
        >
          <FolderSearch />
        </ToolButton>
      </PaneHeader>
      <div className="flex flex-col gap-2 px-3.5 pb-4 text-xs">
        <p dir="ltr" className="font-medium break-all rtl:text-end">
          {clip.filename}
        </p>
        <dl className="flex flex-col gap-1.5">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{label}</dt>
              <dd dir="auto" className="tabular-nums">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
