import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { clipKey } from '@/lib/ai/insight'
import {
  learnedExamples,
  suggestDestination,
  type Suggestion,
} from '@/lib/ai/suggest'
import { destinationLabel, toneStyle } from '@/lib/organizer/destinations'
import { sortClips } from '@/lib/organizer/session'
import type { SwipeConfig, VideoClip } from '@/lib/tauri-bindings'
import { useOrganizerConfig } from '@/services/organizer-config'
import { useAiStore } from '@/store/ai-store'
import { useOrganizerStore } from '@/store/organizer-store'
import { useUIStore } from '@/store/ui-store'
import { ClipThumbnail } from './ClipThumbnail'
import { SuggestionReasonText } from './SuggestionReasonText'

interface Proposal {
  clip: VideoClip
  suggestion: Suggestion
}

function propose(swipe: SwipeConfig): Proposal[] {
  const { insights, decisions } = useAiStore.getState()
  const examples = learnedExamples(insights)
  return useOrganizerStore
    .getState()
    .clips.flatMap(clip => {
      const key = clipKey(clip)
      const insight = insights[key]
      const suggestion =
        insight && suggestDestination(insight, examples, swipe, decisions[key])
      return suggestion ? [{ clip, suggestion }] : []
    })
    .sort((a, b) => b.suggestion.confidence - a.suggestion.confidence)
}

/** Every suggestion for the queue at once. Nothing moves until confirmed. */
export function BatchSort() {
  const open = useUIStore(state => state.batchSortOpen)
  const setOpen = useUIStore(state => state.setBatchSortOpen)
  const [isSorting, setIsSorting] = useState(false)

  return (
    <Dialog open={open} onOpenChange={next => !isSorting && setOpen(next)}>
      <DialogContent className="sm:max-w-2xl" showCloseButton={!isSorting}>
        <BatchForm
          isSorting={isSorting}
          onSortingChange={setIsSorting}
          onDone={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  )
}

interface BatchFormProps {
  isSorting: boolean
  onSortingChange: (sorting: boolean) => void
  onDone: () => void
}

function BatchForm({ isSorting, onSortingChange, onDone }: BatchFormProps) {
  const { t } = useTranslation()
  const { swipe } = useOrganizerConfig()
  // Fixed while the dialog is open, so rows do not move under the pointer.
  const [proposals] = useState(() => propose(swipe))
  const [excluded, setExcluded] = useState<string[]>([])
  const [done, setDone] = useState(0)
  const chosen = proposals.filter(({ clip }) => !excluded.includes(clip.id))

  const toggle = (id: string) =>
    setExcluded(prev =>
      prev.includes(id) ? prev.filter(other => other !== id) : [...prev, id]
    )

  const apply = async () => {
    onSortingChange(true)
    await sortClips(
      chosen.map(({ clip, suggestion }) => ({
        clip,
        direction: suggestion.direction,
      })),
      setDone
    )
    onSortingChange(false)
    onDone()
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('ai.batch.title')}</DialogTitle>
        <DialogDescription>
          {t(proposals.length > 0 ? 'ai.batch.description' : 'ai.batch.empty')}
        </DialogDescription>
      </DialogHeader>

      {proposals.length > 0 && (
        <ul className="-mx-2 max-h-[50vh] overflow-y-auto border-y py-1">
          {proposals.map(({ clip, suggestion }) => {
            const action = swipe[suggestion.direction]
            return (
              <li key={clip.id} style={toneStyle(action, swipe)}>
                <label className="flex items-center gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-foreground/5">
                  <Checkbox
                    checked={!excluded.includes(clip.id)}
                    disabled={isSorting}
                    onCheckedChange={() => toggle(clip.id)}
                  />
                  <ClipThumbnail path={clip.path} />
                  <span className="min-w-0 flex-1">
                    <span
                      dir="ltr"
                      className="block truncate font-medium rtl:text-end"
                    >
                      {clip.filename}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      <SuggestionReasonText suggestion={suggestion} />
                    </span>
                  </span>
                  <span className="max-w-40 shrink-0 truncate font-medium text-(--tone)">
                    {destinationLabel(action, t)}
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={onDone} disabled={isSorting}>
          {t(
            proposals.length > 0
              ? 'organizer.settings.cancel'
              : 'ai.batch.close'
          )}
        </Button>
        {proposals.length > 0 && (
          <Button
            onClick={() => void apply()}
            disabled={isSorting || chosen.length === 0}
          >
            {isSorting
              ? t('ai.batch.sorting', { done, total: chosen.length })
              : t('ai.batch.apply', { count: chosen.length })}
          </Button>
        )}
      </DialogFooter>
    </>
  )
}
