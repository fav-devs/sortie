import { useTranslation } from 'react-i18next'
import { Folder } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { folderName } from '@/lib/organizer/destinations'
import { openFolder, pickFolder } from '@/lib/organizer/session'
import { useOrganizerConfig } from '@/services/organizer-config'
import { useOrganizerStore } from '@/store/organizer-store'
import { useUIStore } from '@/store/ui-store'
import { DestinationMap } from './DestinationMap'

/** Shown until a folder is open: choose one, and see what the arrows do. */
export function StartScreen() {
  const { t } = useTranslation()
  const { swipe, recent_folders: recentFolders = [] } = useOrganizerConfig()
  const isLoading = useOrganizerStore(state => state.isLoading)
  const setOrganizerSettingsOpen = useUIStore(
    state => state.setOrganizerSettingsOpen
  )

  return (
    <div className="flex h-full items-center justify-center overflow-y-auto bg-stage p-10">
      <div className="grid w-full max-w-5xl grid-cols-2 items-center gap-16">
        <div className="flex flex-col items-start gap-6">
          <div className="flex flex-col gap-3">
            <h1 className="text-4xl leading-[1.1] font-semibold text-balance">
              {t('organizer.start.title')}
            </h1>
            <p className="max-w-sm text-base text-pretty text-muted-foreground">
              {t('organizer.start.description')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button
              size="lg"
              onClick={() => void pickFolder()}
              disabled={isLoading}
            >
              {t(isLoading ? 'organizer.loading' : 'organizer.selectFolder')}
            </Button>
            <span className="text-sm text-muted-foreground">
              {t('organizer.start.drop')}
            </span>
          </div>

          {recentFolders.length > 0 && (
            <div className="w-full max-w-sm">
              <h2 className="mb-1.5 text-sm font-semibold">
                {t('organizer.start.recent')}
              </h2>
              <ul className="-mx-2">
                {recentFolders.map(path => (
                  <li key={path}>
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => void openFolder(path)}
                      className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-start text-sm hover:bg-foreground/6 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
                    >
                      <Folder className="size-4 shrink-0 text-muted-foreground" />
                      <bdi className="shrink-0 font-medium">
                        {folderName(path)}
                      </bdi>
                      <span
                        dir="ltr"
                        title={path}
                        className="truncate text-xs text-muted-foreground"
                      >
                        {path}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="flex flex-col items-center gap-6">
          <div className="w-full">
            <DestinationMap swipe={swipe} />
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setOrganizerSettingsOpen(true)}
          >
            {t('organizer.start.change')}
          </Button>
        </div>
      </div>
    </div>
  )
}
