import { useQuery } from '@tanstack/react-query'
import { DEFAULT_ORGANIZER_CONFIG } from '@/lib/organizer/config'
import { organizerConfigQuery } from '@/lib/organizer/config-query'
import type { OrganizerConfig } from '@/lib/tauri-bindings'

/** Swipe directions and recent folders. Defaults until the file has loaded. */
export function useOrganizerConfig(): OrganizerConfig {
  const { data } = useQuery(organizerConfigQuery)
  return data ?? DEFAULT_ORGANIZER_CONFIG
}
