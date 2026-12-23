import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import type { Decision } from '@/lib/ai/decisions'
import type { ClipInsight } from '@/lib/ai/insight'
import type { DecisionError } from '@/lib/tauri-bindings'

export type AiStatus = 'off' | 'loading' | 'ready' | 'failed'

interface AiState {
  status: AiStatus
  /** Model download, 0 to 1. */
  progress: number
  error: string | null
  /** Everything known about clips, by clipKey. Oldest first. */
  insights: Record<string, ClipInsight>
  /** Clips that could not be read, so they are not tried again. */
  unreadable: Record<string, true>
  /** What the decision model answered this session, by clipKey. */
  decisions: Record<string, Decision>
  /** Set when the decision model stopped answering. It is not asked again
   * until this is cleared. */
  decisionError: DecisionError | null

  setStatus: (status: AiStatus, error?: string) => void
  setProgress: (progress: number) => void
  setInsights: (insights: ClipInsight[]) => void
  addInsight: (insight: ClipInsight) => void
  setDestination: (key: string, destination: string | null) => void
  markUnreadable: (key: string) => void
  addDecision: (key: string, decision: Decision) => void
  setDecisionError: (error: DecisionError | null) => void
  /** Forget what was learned from sorting, but keep what clips look like. */
  forgetDestinations: () => void
}

export const useAiStore = create<AiState>()(
  devtools(
    set => ({
      status: 'off',
      progress: 0,
      error: null,
      insights: {},
      unreadable: {},
      decisions: {},
      decisionError: null,

      setStatus: (status, error) =>
        set({ status, error: error ?? null }, undefined, 'setStatus'),

      setProgress: progress => set({ progress }, undefined, 'setProgress'),

      setInsights: insights =>
        set(
          { insights: Object.fromEntries(insights.map(i => [i.key, i])) },
          undefined,
          'setInsights'
        ),

      addInsight: insight =>
        set(
          state => ({
            insights: { ...state.insights, [insight.key]: insight },
          }),
          undefined,
          'addInsight'
        ),

      setDestination: (key, destination) =>
        set(
          state => {
            const insight = state.insights[key]
            if (!insight || insight.destination === destination) return {}
            const { [key]: _, ...others } = state.insights
            // Move it to the end, because the library drops the oldest first.
            return {
              insights: { ...others, [key]: { ...insight, destination } },
            }
          },
          undefined,
          'setDestination'
        ),

      markUnreadable: key =>
        set(
          state => ({ unreadable: { ...state.unreadable, [key]: true } }),
          undefined,
          'markUnreadable'
        ),

      addDecision: (key, decision) =>
        set(
          state => ({ decisions: { ...state.decisions, [key]: decision } }),
          undefined,
          'addDecision'
        ),

      setDecisionError: decisionError =>
        set({ decisionError }, undefined, 'setDecisionError'),

      forgetDestinations: () =>
        set(
          state => ({
            insights: Object.fromEntries(
              Object.entries(state.insights).map(([key, insight]) => [
                key,
                { ...insight, destination: null },
              ])
            ),
          }),
          undefined,
          'forgetDestinations'
        ),
    }),
    { name: 'ai-store' }
  )
)
