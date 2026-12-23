import { useTranslation } from 'react-i18next'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import { useIsMacOS } from '@/hooks/use-platform'
import { useUIStore } from '@/store/ui-store'

export function KeyboardShortcutsHelp() {
  const { t } = useTranslation()
  const open = useUIStore(state => state.organizerShortcutsHelpOpen)
  const setOpen = useUIStore(state => state.setOrganizerShortcutsHelpOpen)
  const mod = useIsMacOS() ? '⌘' : 'Ctrl'

  const groups = [
    {
      title: t('organizer.shortcuts.sorting'),
      rows: [
        [['←', '↑', '↓', '→'], t('organizer.shortcuts.swipe')],
        [['Enter'], t('organizer.shortcuts.accept')],
        [['Z'], t('organizer.shortcuts.undo')],
        [[mod, 'O'], t('organizer.shortcuts.openFolder')],
        [[mod, '.'], t('organizer.shortcuts.settings')],
        [[mod, 'K'], t('organizer.shortcuts.palette')],
        [['?'], t('organizer.shortcuts.toggleHelp')],
      ],
    },
    {
      title: t('organizer.shortcuts.playback'),
      rows: [
        [[t('organizer.keys.space')], t('organizer.shortcuts.playPause')],
        [['J', 'L'], t('organizer.shortcuts.seek')],
        [[',', '.'], t('organizer.shortcuts.frame')],
        [['1', '–', '5'], t('organizer.shortcuts.speed')],
        [['M'], t('organizer.shortcuts.mute')],
      ],
    },
  ] as { title: string; rows: [string[], string][] }[]

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent data-shortcuts-help className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('organizer.shortcuts.title')}</DialogTitle>
          <DialogDescription>
            {t('organizer.shortcuts.description')}
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-10">
          {groups.map(group => (
            <section key={group.title}>
              <h3 className="mb-2 text-sm font-semibold">{group.title}</h3>
              <dl className="flex flex-col gap-2.5">
                {group.rows.map(([keys, description]) => (
                  <div
                    key={description}
                    className="flex items-center justify-between gap-4"
                  >
                    <dt className="text-sm text-muted-foreground">
                      {description}
                    </dt>
                    <dd dir="ltr" className="shrink-0">
                      <KbdGroup>
                        {keys.map(key =>
                          key === '–' ? (
                            <span key={key} className="text-muted-foreground">
                              –
                            </span>
                          ) : (
                            <Kbd key={key}>{key}</Kbd>
                          )
                        )}
                      </KbdGroup>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
