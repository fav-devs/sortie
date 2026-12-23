import { describe, expect, it } from 'vitest'
import { insight } from '@/test/organizer-fixtures'
import { decodeEmbedding, encodeEmbedding, similarity } from './embedding'
import {
  describeClip,
  matchesSearch,
  toInsight,
  toRecord,
  type FrameAnalysis,
} from './insight'

const frame = (
  confidences: Record<string, number>,
  sharpness = 0.8
): FrameAnalysis => ({
  model: 'eye@test',
  confidences,
  scores: { keeper: 0.6, aesthetic: 0.4 },
  embedding: Float32Array.from([1, 0]),
  sharpness,
})
const file = { filename: 'a.mp4', size: 10 }

describe('embeddings', () => {
  it('survive storage with almost the same similarity', () => {
    const wave = Float32Array.from({ length: 512 }, (_, i) => Math.sin(i))
    const stored = decodeEmbedding(encodeEmbedding(wave))
    expect(similarity(stored, stored)).toBeCloseTo(1, 5)
    expect(
      similarity(stored, decodeEmbedding(encodeEmbedding(wave.map(v => -v))))
    ).toBeCloseTo(-1, 2)
  })
})

describe('describeClip', () => {
  it('keeps content seen in any frame, without general judgements', () => {
    const { tags } = describeClip(file, [
      frame({ dog: 0.2, beach: 0.7, photo: 0.99, keeper: 0.9 }),
      frame({ dog: 0.9, beach: 0.6 }),
    ])
    expect(tags.map(tag => tag.id)).toEqual(['dog', 'beach'])
  })

  it('does not trust the model on what was filmed by accident', () => {
    const insight = describeClip(file, [frame({ accidental: 0.95, dog: 0.9 })])
    expect(insight.flaws).toEqual([])
    expect(insight.tags.map(tag => tag.id)).toEqual(['dog'])

    const saved = toRecord({
      ...insight,
      flaws: [{ id: 'accidental', confidence: 0.95 }],
    })
    expect(toInsight(saved).flaws).toEqual([])
  })

  it('calls a clip blurry only when it is soft from start to end', () => {
    const flaws = (...sharpness: number[]) =>
      describeClip(
        file,
        sharpness.map(value => frame({}, value))
      ).flaws.map(flaw => flaw.id)
    expect(flaws(0.005, 0.01)).toEqual(['blurry'])
    expect(flaws(0.005, 0.6)).toEqual([])
    // Shallow focus or low resolution, not a mistake.
    expect(flaws(0.1, 0.16)).toEqual([])
  })

  it('is the same after being saved and loaded', () => {
    const before = describeClip(file, [frame({ dog: 0.9 })])
    const after = toInsight(JSON.parse(JSON.stringify(toRecord(before))))
    expect(toRecord(after)).toEqual(toRecord(before))
    expect(similarity(after.vector, before.vector)).toBeCloseTo(1, 2)
  })
})

describe('matchesSearch', () => {
  const seen = insight('a', [1], {
    tags: [{ id: 'group_shot', confidence: 1 }],
  })
  it.each([
    ['', true],
    ['A001', true],
    ['group', true],
    ['shot a001', true],
    ['dog', false],
  ])('%s → %s', (search, expected) => {
    expect(matchesSearch(search, 'a001.mov', seen)).toBe(expected)
  })
})
