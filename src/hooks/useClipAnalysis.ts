import { useEffect } from 'react'
import { retryDecisions, startAnalysis, stopAnalysis } from '@/lib/ai/analyzer'
import { useAiSettings, useOrganizerConfig } from '@/services/organizer-config'

/** Keep background analysis in step with the saved settings. */
export function useClipAnalysis() {
  const config = useOrganizerConfig()
  const { enabled } = useAiSettings()

  useEffect(() => {
    if (enabled) void startAnalysis()
    else void stopAnalysis()
  }, [enabled])

  // Other folders or another server can change what the decision model says.
  useEffect(() => retryDecisions(), [config])
}
