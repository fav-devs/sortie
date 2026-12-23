import { clipKey, type ClipInsight } from '@/lib/ai/insight'
import { learnedExamples, suggestDestination } from '@/lib/ai/suggest'
import type { Suggestion } from '@/lib/ai/suggest'
import type { VideoClip } from '@/lib/tauri-bindings'
import { useOrganizerConfig } from '@/services/organizer-config'
import { useAiStore } from '@/store/ai-store'

/** What the vision model saw in a clip, once it has looked. */
export function useClipInsight(clip: VideoClip | undefined) {
  return useAiStore((state): ClipInsight | undefined =>
    state.status === 'off' || !clip ? undefined : state.insights[clipKey(clip)]
  )
}

/** Where a clip probably belongs. Null without a good reason to guess. */
export function useSuggestion(clip: VideoClip | undefined): Suggestion | null {
  const { swipe } = useOrganizerConfig()
  const insight = useClipInsight(clip)
  const insights = useAiStore(state => state.insights)
  const decision = useAiStore(state =>
    clip ? state.decisions[clipKey(clip)] : undefined
  )
  return insight
    ? suggestDestination(insight, learnedExamples(insights), swipe, decision)
    : null
}
