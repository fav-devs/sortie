import { encodeEmbedding, meanEmbedding } from '@/lib/ai/embedding'
import type { ClipInsight } from '@/lib/ai/insight'
import type { VideoClip } from '@/lib/tauri-bindings'

export const clip = (id: string, size = 100): VideoClip => ({
  id,
  path: `/card/${id}.mp4`,
  filename: `${id}.mp4`,
  size,
  duration_secs: 0,
  format: 'mp4',
})

/** An insight whose embedding points in the direction of `vector`. */
export const insight = (
  key: string,
  vector: number[],
  overrides: Partial<ClipInsight> = {}
): ClipInsight => {
  const direction = meanEmbedding([Float32Array.from(vector)])
  return {
    key,
    model: 'eye@test',
    tags: [],
    flaws: [],
    quality: 0.5,
    embedding: encodeEmbedding(direction),
    destination: null,
    vector: direction,
    ...overrides,
  }
}
