import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import i18n from '@/i18n/config'
import {
  DEFAULT_AI_SETTINGS,
  DEFAULT_ORGANIZER_CONFIG,
} from '@/lib/organizer/config'
import {
  organizerConfigQuery,
  saveAiSettings,
} from '@/lib/organizer/config-query'
import type { AiSettings, OrganizerConfig } from '@/lib/tauri-bindings'

/** Swipe directions and recent folders. Defaults until the file has loaded. */
export function useOrganizerConfig(): OrganizerConfig {
  const { data } = useQuery(organizerConfigQuery)
  return data ?? DEFAULT_ORGANIZER_CONFIG
}

export function useAiSettings(): AiSettings {
  return useOrganizerConfig().ai ?? DEFAULT_AI_SETTINGS
}

/** Change analysis settings. The analysis itself follows them. */
export function useSaveAiSettings() {
  return useMutation({
    mutationFn: saveAiSettings,
    onError: error =>
      toast.error(i18n.t('ai.prefs.saveError', { message: error.message })),
  })
}
