import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { open as openDialog } from '@tauri-apps/plugin-dialog'
import { FolderOpen } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DEFAULT_ORGANIZER_CONFIG,
  SWIPE_DIRECTIONS,
  type SwipeDirection,
} from '@/lib/organizer/config'
import { saveSwipeConfig } from '@/lib/organizer/config-query'
import { destinationKey, toneStyle } from '@/lib/organizer/destinations'
import type { SwipeAction, SwipeConfig } from '@/lib/tauri-bindings'
import { useAiSettings, useOrganizerConfig } from '@/services/organizer-config'
import { useUIStore } from '@/store/ui-store'
import { DirectionKey } from './DirectionKey'
import { ToolButton } from './ToolButton'

const ACTION_TYPES: SwipeAction['type'][] = ['Move', 'Skip', 'Delete']

const isMissingFolder = (action: SwipeAction) =>
  action.type === 'Move' && action.target.trim() === ''

export function OrganizerSettings() {
  const { t } = useTranslation()
  const open = useUIStore(state => state.organizerSettingsOpen)
  const setOpen = useUIStore(state => state.setOrganizerSettingsOpen)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('organizer.settings.title')}</DialogTitle>
          <DialogDescription>
            {t('organizer.settings.description')}
          </DialogDescription>
        </DialogHeader>
        {/* Mounted with the dialog, so every visit starts from the saved values. */}
        <SwipeForm onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

function SwipeForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation()
  const { swipe: saved } = useOrganizerConfig()
  const { enabled, decisions, descriptions } = useAiSettings()
  const [draft, setDraft] = useState<SwipeConfig>(saved)
  // Kept per direction while editing, so renaming a folder keeps its text.
  const [notes, setNotes] = useState(
    () =>
      Object.fromEntries(
        SWIPE_DIRECTIONS.map(d => [
          d,
          descriptions[destinationKey(saved[d])] ?? '',
        ])
      ) as Record<SwipeDirection, string>
  )
  const [isSaving, setIsSaving] = useState(false)
  const isIncomplete = SWIPE_DIRECTIONS.some(d => isMissingFolder(draft[d]))

  const setAction = (direction: SwipeDirection, action: SwipeAction) =>
    setDraft(prev => ({ ...prev, [direction]: action }))

  const setType = (direction: SwipeDirection, type: SwipeAction['type']) => {
    if (type !== 'Move') {
      setAction(direction, { type })
      return
    }
    // Offer the folder this direction had before, so a change is easy to reverse.
    const before = saved[direction]
    setAction(direction, {
      type,
      target: before.type === 'Move' ? before.target : '',
    })
  }

  const browse = async (direction: SwipeDirection) => {
    const target = await openDialog({ directory: true, multiple: false })
    if (typeof target === 'string') {
      setAction(direction, { type: 'Move', target })
    }
  }

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setIsSaving(true)
    try {
      const written = SWIPE_DIRECTIONS.filter(d => draft[d].type === 'Move')
        .map(d => [destinationKey(draft[d]), notes[d].trim()] as const)
        // Two directions can share a folder. An empty field must not win.
        .sort((a, b) => a[1].length - b[1].length)
      await saveSwipeConfig(draft, {
        ...descriptions,
        ...Object.fromEntries(written),
      })
      toast.success(t('organizer.settings.saved'))
      onDone()
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      toast.error(t('organizer.settings.saveError', { message }))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form onSubmit={event => void save(event)} className="flex flex-col gap-5">
      <ul className="divide-y border-y">
        {SWIPE_DIRECTIONS.map(direction => {
          const action = draft[direction]
          const name = t(`organizer.settings.directions.${direction}`)
          return (
            <li
              key={direction}
              style={toneStyle(action, draft)}
              className="flex min-h-14 items-center gap-3 py-2.5"
            >
              <DirectionKey direction={direction} />
              <Select
                value={action.type}
                onValueChange={type =>
                  setType(direction, type as SwipeAction['type'])
                }
              >
                <SelectTrigger aria-label={name} className="w-48 shrink-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ACTION_TYPES.map(type => (
                    <SelectItem key={type} value={type}>
                      {t(`organizer.settings.actions.${type}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {action.type === 'Move' ? (
                <div className="grid min-w-0 flex-1 grid-cols-[1fr_auto] items-center gap-1">
                  <Input
                    dir="ltr"
                    value={action.target}
                    title={action.target}
                    aria-label={t('organizer.settings.folderFor', {
                      direction: name,
                    })}
                    aria-invalid={isMissingFolder(action)}
                    placeholder={t('organizer.settings.folderPlaceholder')}
                    onChange={event =>
                      setAction(direction, {
                        type: 'Move',
                        target: event.target.value,
                      })
                    }
                  />
                  <ToolButton
                    label={t('organizer.settings.browse')}
                    onClick={() => void browse(direction)}
                  >
                    <FolderOpen />
                  </ToolButton>
                  {enabled && decisions && (
                    <Input
                      value={notes[direction]}
                      aria-label={t('ai.decisions.descriptionFor', {
                        direction: name,
                      })}
                      placeholder={t('ai.decisions.descriptionPlaceholder')}
                      maxLength={200}
                      onChange={event => {
                        const { value } = event.target
                        setNotes(prev => ({ ...prev, [direction]: value }))
                      }}
                    />
                  )}
                </div>
              ) : (
                <p className="flex-1 text-xs text-muted-foreground">
                  {t(`organizer.settings.hints.${action.type}`)}
                </p>
              )}
            </li>
          )
        })}
      </ul>
      <p className="-mt-2 text-xs text-muted-foreground">
        {t(
          isIncomplete
            ? 'organizer.settings.incomplete'
            : 'organizer.settings.folderHint'
        )}
      </p>

      <DialogFooter className="sm:justify-between">
        <Button
          type="button"
          variant="ghost"
          onClick={() => setDraft(DEFAULT_ORGANIZER_CONFIG.swipe)}
          disabled={isSaving}
        >
          {t('organizer.settings.resetDefaults')}
        </Button>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onDone}
            disabled={isSaving}
          >
            {t('organizer.settings.cancel')}
          </Button>
          <Button type="submit" disabled={isSaving || isIncomplete}>
            {t(
              isSaving ? 'organizer.settings.saving' : 'organizer.settings.save'
            )}
          </Button>
        </div>
      </DialogFooter>
    </form>
  )
}
