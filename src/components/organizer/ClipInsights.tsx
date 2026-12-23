import { useTranslation } from 'react-i18next'
import { TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useClipInsight, useSuggestion } from '@/hooks/useClipInsight'
import { useAiSettings, useSaveAiSettings } from '@/services/organizer-config'
import { retryDecisions, startAnalysis } from '@/lib/ai/analyzer'
import { decisionErrorText } from '@/lib/ai/decisions'
import { EYE_DOWNLOAD_BYTES } from '@/lib/ai/eye'
import { clipKey, tagName } from '@/lib/ai/insight'
import { formatSize } from '@/lib/organizer/format'
import { useAiStore } from '@/store/ai-store'
import { useOrganizerStore } from '@/store/organizer-store'
import { PaneHeader } from './PaneHeader'
import { SimilarTakes } from './SimilarTakes'
import { SuggestionReasonText } from './SuggestionReasonText'

/** What the vision model makes of the clip on stage. */
export function ClipInsights() {
  const { t } = useTranslation()
  const clip = useOrganizerStore(state => state.clips[state.currentIndex])
  const status = useAiStore(state => state.status)
  if (!clip) return null

  return (
    <section className="border-t">
      <PaneHeader title={t('ai.title')} />
      <div className="flex flex-col gap-3 px-3.5 pb-4 text-xs">
        {status === 'off' && <Intro />}
        {status === 'loading' && <Loading />}
        {status === 'failed' && <Failed />}
        {status === 'ready' && <Findings />}
      </div>
    </section>
  )
}

function Intro() {
  const { t, i18n } = useTranslation()
  const save = useSaveAiSettings()
  return (
    <>
      <p className="text-pretty text-muted-foreground">{t('ai.intro.body')}</p>
      <Button
        size="sm"
        variant="outline"
        className="self-start"
        disabled={save.isPending}
        onMouseDown={event => event.preventDefault()}
        onClick={() => save.mutate({ enabled: true })}
      >
        {t('ai.intro.enable')}
      </Button>
      <p className="text-pretty text-muted-foreground">
        {t('ai.intro.privacy', {
          size: formatSize(EYE_DOWNLOAD_BYTES, i18n.language),
        })}
      </p>
    </>
  )
}

function Loading() {
  const { t } = useTranslation()
  const progress = useAiStore(state => state.progress)
  const percent = Math.round(progress * 100)
  return (
    <>
      <p className="text-muted-foreground tabular-nums">
        {t('ai.loading', { percent })}
      </p>
      <div
        role="progressbar"
        aria-label={t('ai.loading', { percent })}
        aria-valuenow={percent}
        className="h-1 overflow-hidden rounded-full bg-foreground/10"
      >
        <div
          className="h-full bg-primary transition-[width] duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
    </>
  )
}

function Failed() {
  const { t } = useTranslation()
  const error = useAiStore(state => state.error)
  return (
    <>
      <p className="break-words text-muted-foreground">
        {t('ai.failed', { message: error })}
      </p>
      <Button
        size="sm"
        variant="outline"
        className="self-start"
        onMouseDown={event => event.preventDefault()}
        onClick={() => void startAnalysis()}
      >
        {t('ai.retry')}
      </Button>
    </>
  )
}

function Findings() {
  const { t } = useTranslation()
  const clip = useOrganizerStore(state => state.clips[state.currentIndex])
  const insight = useClipInsight(clip)
  const suggestion = useSuggestion(clip)
  const isUnreadable = useAiStore(
    state => clip !== undefined && state.unreadable[clipKey(clip)] === true
  )

  if (!insight) {
    return (
      <p className="text-muted-foreground">
        {t(isUnreadable ? 'ai.unreadable' : 'ai.looking')}
      </p>
    )
  }

  return (
    <>
      <p className="text-pretty text-muted-foreground">
        {suggestion ? (
          <SuggestionReasonText suggestion={suggestion} />
        ) : (
          t('ai.suggestion.none')
        )}
      </p>
      {insight.flaws.length > 0 && (
        <ul className="flex flex-col gap-1">
          {insight.flaws.map(flaw => (
            <li key={flaw.id} className="flex items-center gap-1.5 font-medium">
              <TriangleAlert aria-hidden className="size-3.5 text-(--flag)" />
              {t(`ai.flaw.${flaw.id}`)}
            </li>
          ))}
        </ul>
      )}
      {insight.tags.length > 0 && (
        <ul
          aria-label={t('ai.tags')}
          dir="ltr"
          className="flex flex-wrap gap-1 rtl:justify-end"
        >
          {insight.tags.slice(0, 8).map(tag => (
            <li key={tag.id} className="rounded bg-foreground/8 px-1.5 py-0.5">
              {tagName(tag.id)}
            </li>
          ))}
        </ul>
      )}
      <SimilarTakes />
      <DecisionProblem />
    </>
  )
}

/** Shown when the decision model is on but has stopped answering. */
function DecisionProblem() {
  const { t } = useTranslation()
  const { decisions } = useAiSettings()
  const error = useAiStore(state => state.decisionError)
  if (!decisions || !error) return null

  return (
    <div className="flex flex-col gap-2 border-t pt-3">
      <p className="text-pretty text-muted-foreground">
        {decisionErrorText(error, t)}
      </p>
      <Button
        size="sm"
        variant="outline"
        className="self-start"
        onMouseDown={event => event.preventDefault()}
        onClick={retryDecisions}
      >
        {t('ai.retry')}
      </Button>
    </div>
  )
}
