import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation } from '@tanstack/react-query'
import { writeText } from '@tauri-apps/plugin-clipboard-manager'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { checkDecisionModel, decisionErrorText } from '@/lib/ai/decisions'
import { EYE_DOWNLOAD_BYTES } from '@/lib/ai/eye'
import { forgetLearning } from '@/lib/ai/library'
import { learnedExamples } from '@/lib/ai/suggest'
import { formatSize } from '@/lib/organizer/format'
import { useAiSettings, useSaveAiSettings } from '@/services/organizer-config'
import { useAiStore } from '@/store/ai-store'
import { SettingsField, SettingsSection } from '../shared/SettingsComponents'

/** The batch holds two small frames and every folder description. */
const START_COMMAND =
  'llama-server -hf LiquidAI/d1-2B-GGUF:Q8_0 -c 4096 -b 2048 -ub 2048'

export function SuggestionsPane() {
  const { t, i18n } = useTranslation()
  const { enabled } = useAiSettings()
  const save = useSaveAiSettings()
  const learned = useAiStore(state => learnedExamples(state.insights).length)

  return (
    <div className="space-y-6">
      <SettingsSection title={t('ai.prefs.analysis')}>
        <SettingsField
          label={t('ai.prefs.enable')}
          description={t('ai.prefs.enableHint', {
            size: formatSize(EYE_DOWNLOAD_BYTES, i18n.language),
          })}
        >
          <Switch
            aria-label={t('ai.prefs.enable')}
            checked={enabled}
            disabled={save.isPending}
            onCheckedChange={checked => save.mutate({ enabled: checked })}
          />
        </SettingsField>
        <SettingsField
          label={t('ai.prefs.learned')}
          description={t('ai.prefs.learnedHint', { count: learned })}
        >
          <Button
            variant="outline"
            size="sm"
            disabled={learned === 0}
            onClick={forgetLearning}
          >
            {t('ai.prefs.forget')}
          </Button>
        </SettingsField>
        <p className="text-sm text-pretty text-muted-foreground">
          {t('ai.prefs.credit')}
        </p>
      </SettingsSection>
      {enabled && <DecisionSettings />}
    </div>
  )
}

function DecisionSettings() {
  const { t } = useTranslation()
  const { decisions, server_url } = useAiSettings()
  const save = useSaveAiSettings()
  const [address, setAddress] = useState(server_url)
  const check = useMutation({
    mutationFn: async () => {
      const result = await checkDecisionModel(address)
      // Only keep an address that works.
      if (result.status === 'ok') {
        await save.mutateAsync({ server_url: address.trim() })
      }
      return result
    },
  })

  const copy = async () => {
    try {
      await writeText(START_COMMAND)
      toast.success(t('ai.decisions.copied'))
    } catch (error) {
      toast.error(String(error))
    }
  }

  return (
    <SettingsSection title={t('ai.decisions.title')}>
      <SettingsField
        label={t('ai.decisions.enable')}
        description={t('ai.decisions.enableHint')}
      >
        <Switch
          aria-label={t('ai.decisions.enable')}
          checked={decisions}
          disabled={save.isPending}
          onCheckedChange={checked => save.mutate({ decisions: checked })}
        />
      </SettingsField>
      {decisions && (
        <>
          <SettingsField
            label={t('ai.decisions.start')}
            description={t('ai.decisions.startHint')}
          >
            <div className="flex items-center gap-2">
              <code
                dir="ltr"
                className="min-w-0 flex-1 rounded-md bg-muted px-2.5 py-2 text-xs break-words"
              >
                {START_COMMAND}
              </code>
              <Button variant="outline" size="sm" onClick={() => void copy()}>
                {t('ai.decisions.copy')}
              </Button>
            </div>
          </SettingsField>
          <SettingsField label={t('ai.decisions.address')}>
            <form
              className="flex gap-2"
              onSubmit={event => {
                event.preventDefault()
                check.mutate()
              }}
            >
              <Input
                dir="ltr"
                value={address}
                aria-label={t('ai.decisions.address')}
                onChange={event => {
                  setAddress(event.target.value)
                  check.reset()
                }}
              />
              <Button
                type="submit"
                variant="outline"
                disabled={check.isPending}
              >
                {t(
                  check.isPending
                    ? 'ai.decisions.checking'
                    : 'ai.decisions.check'
                )}
              </Button>
            </form>
            <p
              role="status"
              className="min-h-5 text-sm text-pretty break-words text-muted-foreground"
            >
              {check.data && (
                // The pane scrolls, and the answer comes in below the fold.
                <span
                  ref={node => node?.scrollIntoView({ block: 'nearest' })}
                  className="block pb-1"
                >
                  {check.data.status === 'ok'
                    ? t('ai.decisions.connected', { model: check.data.data })
                    : decisionErrorText(check.data.error, t)}
                </span>
              )}
            </p>
          </SettingsField>
        </>
      )}
    </SettingsSection>
  )
}
