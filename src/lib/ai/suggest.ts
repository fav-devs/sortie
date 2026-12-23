import { SWIPE_DIRECTIONS, type SwipeDirection } from '@/lib/organizer/config'
import { destinationKey } from '@/lib/organizer/destinations'
import type { SwipeConfig } from '@/lib/tauri-bindings'
import type { Decision } from './decisions'
import { similarity } from './embedding'
import type { ClipInsight } from './insight'

export type SuggestionReason =
  | { type: 'flaw'; flaw: string }
  /** `count` similar clips went to the same place. */
  | { type: 'learned'; count: number }
  /** The decision model chose the folder from its name or description. */
  | { type: 'decided' }

export interface Suggestion {
  direction: SwipeDirection
  /** 0 to 1. */
  confidence: number
  reason: SuggestionReason
}

/** Compare with this many of the most similar sorted clips. */
const NEIGHBOURS = 7
/**
 * Below this, two clips have too little in common to learn from. Unrelated
 * footage scored 0.4 to 0.7 and the same kind of scene 0.8 to 0.9.
 */
const MIN_SIMILARITY = 0.7
/** Fewer decisions than this say more about chance than about the user. */
const MIN_EXAMPLES = 4
/** Share of the evidence one destination needs before it is suggested. */
const MIN_AGREEMENT = 0.6
/** Only point at the trash when the model is nearly certain. */
const FLAW_CONFIDENCE = 0.8
/** Below this the decision model was wrong about as often as right. */
const DECISION_CONFIDENCE = 0.7

/** Older decisions say less about today's footage and cost time to compare. */
const MAX_EXAMPLES = 300

/** The clips the user sorted most recently, with where they went. */
export function learnedExamples(
  insights: Record<string, ClipInsight>
): ClipInsight[] {
  return Object.values(insights)
    .filter(insight => insight.destination !== null)
    .slice(-MAX_EXAMPLES)
}

function directionFor(
  destination: string,
  swipe: SwipeConfig
): SwipeDirection | null {
  return (
    SWIPE_DIRECTIONS.find(d => destinationKey(swipe[d]) === destination) ?? null
  )
}

function suggestFromFlaws(
  insight: ClipInsight,
  examples: ClipInsight[],
  swipe: SwipeConfig
): Suggestion | null {
  const trash = directionFor('Delete', swipe)
  const flaw = insight.flaws.find(f => f.confidence >= FLAW_CONFIDENCE)
  if (!trash || !flaw) return null

  // Someone who keeps their blurry clips has already answered this.
  const same = examples.filter(e => e.flaws.some(f => f.id === flaw.id))
  const trashed = same.filter(e => e.destination === 'Delete').length
  if (same.length >= 3 && trashed < same.length / 2) return null

  return {
    direction: trash,
    confidence: flaw.confidence,
    reason: { type: 'flaw', flaw: flaw.id },
  }
}

function suggestFromExamples(
  insight: ClipInsight,
  examples: ClipInsight[],
  swipe: SwipeConfig
): Suggestion | null {
  const usable = examples.filter(
    e => e.destination && directionFor(e.destination, swipe)
  )
  const choices = new Set(usable.map(e => e.destination))
  // With a single destination so far there is no choice to learn.
  if (usable.length < MIN_EXAMPLES || choices.size < 2) return null

  const nearest = usable
    .map(example => ({
      destination: example.destination ?? '',
      similarity: similarity(insight.vector, example.vector),
    }))
    .filter(n => n.similarity >= MIN_SIMILARITY)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, NEIGHBOURS)

  const votes = new Map<string, { weight: number; count: number }>()
  let total = 0
  for (const { destination, similarity } of nearest) {
    // Close matches count for much more than vague ones.
    const weight = (similarity - MIN_SIMILARITY) ** 2 + 0.01
    const vote = votes.get(destination) ?? { weight: 0, count: 0 }
    votes.set(destination, {
      weight: vote.weight + weight,
      count: vote.count + 1,
    })
    total += weight
  }

  const [winner] = [...votes].sort((a, b) => b[1].weight - a[1].weight)
  if (!winner) return null
  const [destination, { weight, count }] = winner
  const direction = directionFor(destination, swipe)
  const confidence = weight / total
  if (!direction || confidence < MIN_AGREEMENT) return null
  return { direction, confidence, reason: { type: 'learned', count } }
}

function suggestFromDecision(
  decision: Decision | undefined,
  swipe: SwipeConfig
): Suggestion | null {
  if (!decision?.destination) return null
  const { destination, confidence } = decision
  const direction = directionFor(destination, swipe)
  if (!direction || confidence < DECISION_CONFIDENCE) return null
  return { direction, confidence, reason: { type: 'decided' } }
}

/**
 * Where a clip probably belongs, or null when there is no good reason to
 * guess. `examples` are clips the user has sorted, in this or past sessions.
 * What the user did with similar clips outweighs what a model thinks.
 */
export function suggestDestination(
  insight: ClipInsight,
  examples: ClipInsight[],
  swipe: SwipeConfig,
  decision?: Decision
): Suggestion | null {
  // A clip that is back in the queue says nothing about itself, and numbers
  // from another version of the model do not compare.
  const others = examples.filter(
    e => e.key !== insight.key && e.model === insight.model
  )
  return (
    suggestFromFlaws(insight, others, swipe) ??
    suggestFromExamples(insight, others, swipe) ??
    suggestFromDecision(decision, swipe)
  )
}
