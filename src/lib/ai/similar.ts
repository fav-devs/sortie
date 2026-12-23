import { similarity } from './embedding'
import type { ClipInsight } from './insight'

/** The model's authors put near-duplicates above about 0.9. */
const SAME_SHOT = 0.9

export interface Take<T> {
  item: T
  insight: ClipInsight
}

/**
 * Takes of the same shot as `current`, itself included, best first. Empty
 * when the clip is one of a kind.
 */
export function takesOf<T>(
  current: Take<T> | undefined,
  others: Take<T>[]
): Take<T>[] {
  if (!current) return []
  const matches = others.filter(
    other =>
      other.item !== current.item &&
      similarity(current.insight.vector, other.insight.vector) >= SAME_SHOT
  )
  if (matches.length === 0) return []
  return [current, ...matches].sort(
    (a, b) => b.insight.quality - a.insight.quality
  )
}
