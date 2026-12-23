import { queryOptions } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'
import { commands, type OrganizerConfig } from '@/lib/tauri-bindings'
import { DEFAULT_ORGANIZER_CONFIG } from './config'

export const organizerConfigQuery = queryOptions({
  queryKey: ['organizer-config'],
  queryFn: async (): Promise<OrganizerConfig> => {
    const result = await commands.loadOrganizerConfig()
    if (result.status === 'error') throw new Error(result.error)
    return result.data
  },
  // Only this app writes the file, and saving updates the cache.
  staleTime: Infinity,
  gcTime: Infinity,
})

/** Current config without waiting. Defaults until the file has loaded. */
export function getOrganizerConfig(): OrganizerConfig {
  return (
    queryClient.getQueryData(organizerConfigQuery.queryKey) ??
    DEFAULT_ORGANIZER_CONFIG
  )
}

async function saveOrganizerConfig(next: OrganizerConfig): Promise<void> {
  const result = await commands.saveOrganizerConfig(next)
  if (result.status === 'error') throw new Error(result.error)
  queryClient.setQueryData(organizerConfigQuery.queryKey, next)
}

export async function saveSwipeConfig(
  swipe: OrganizerConfig['swipe']
): Promise<void> {
  await saveOrganizerConfig({ ...getOrganizerConfig(), swipe })
}

const MAX_RECENT_FOLDERS = 5

/**
 * Move a folder to the top of the recent list. Waits for the saved config and
 * throws if it cannot be read, so it never replaces swipe settings by defaults.
 */
export async function rememberFolder(path: string): Promise<void> {
  const config = await queryClient.ensureQueryData(organizerConfigQuery)
  const others = (config.recent_folders ?? []).filter(p => p !== path)
  await saveOrganizerConfig({
    ...config,
    recent_folders: [path, ...others].slice(0, MAX_RECENT_FOLDERS),
  })
}
