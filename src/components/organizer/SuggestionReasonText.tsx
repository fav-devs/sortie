import { useTranslation } from 'react-i18next'
import type { Suggestion } from '@/lib/ai/suggest'
import { destinationLabel } from '@/lib/organizer/destinations'
import { useOrganizerConfig } from '@/services/organizer-config'

interface SuggestionReasonTextProps {
  suggestion: Suggestion
}

/** One sentence on why the app suggests a destination. */
export function SuggestionReasonText({
  suggestion: { direction, reason },
}: SuggestionReasonTextProps) {
  const { t } = useTranslation()
  const { swipe } = useOrganizerConfig()
  const destination = destinationLabel(swipe[direction], t)

  switch (reason.type) {
    case 'flaw':
      return t('ai.suggestion.flaw', { flaw: t(`ai.flaw.${reason.flaw}`) })
    case 'learned':
      return t('ai.suggestion.learned', { count: reason.count, destination })
    case 'decided':
      return t('ai.suggestion.decided', { destination })
  }
}
