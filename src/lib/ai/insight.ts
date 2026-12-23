import type { ClipRecord, ClipTag, VideoClip } from '@/lib/tauri-bindings'
import {
  decodeEmbedding,
  encodeEmbedding,
  meanEmbedding,
  type Embedding,
} from './embedding'

/**
 * The one problem worth pointing out. The model also judges light, framing and
 * whether a clip was filmed by accident, but called good clips accidental with
 * over 0.9 confidence. A wrong hint here suggests the trash.
 */
const BLURRY = 'blurry'

/** The model's own cutoff for a tag it recommends showing. */
const LIKELY = 0.5
/**
 * Sharpness from 0 to 1 at which a frame stops counting as blurry. Sharp
 * video scored 0.09 or more and footage that is out of focus 0.01 or less.
 */
const BLUR_LIMIT = 0.06
const MAX_TAGS = 12

/**
 * Judgements about the picture rather than what is in it, and tags that are
 * true of nearly every clip. They would only push useful tags out.
 */
const NOT_CONTENT = new Set<string>([
  BLURRY,
  'accidental',
  'eyes_closed',
  'bad_lighting',
  'bad_framing',
  'photo',
  'other',
  'sharp',
  'keeper',
  'forgettable',
  'low_content',
  'technical_flaw',
  'test_or_duplicate_shot',
  'unusable',
  'rotated',
  'reference_photo',
  'sensitive',
  'nsfw_explicit',
  'nsfw_suggestive',
  'blood_injury',
  'violence_protest',
  'accident_disaster',
])

/** The parts of a vision model's answer for one frame that Sortie uses. */
export interface FrameAnalysis {
  model: string
  confidences: Record<string, number>
  scores: { keeper: number; aesthetic: number } | null
  embedding: Embedding | null
  /** 0 is a blur, 1 is crisp. */
  sharpness: number | null
}

/** A record with its embedding ready to compare. */
export interface ClipInsight extends ClipRecord {
  vector: Embedding
}

/** Name and size survive a move to another folder. The path does not. */
export function clipKey(clip: Pick<VideoClip, 'filename' | 'size'>): string {
  return `${clip.filename}|${clip.size}`
}

export function toInsight(record: ClipRecord): ClipInsight {
  return {
    ...record,
    // An earlier version saved flaws that turned out to be unreliable.
    flaws: record.flaws.filter(flaw => flaw.id === BLURRY),
    vector: decodeEmbedding(record.embedding),
  }
}

export function toRecord({
  key,
  model,
  tags,
  flaws,
  quality,
  embedding,
  destination,
}: ClipInsight): ClipRecord {
  return { key, model, tags, flaws, quality, embedding, destination }
}

const mean = (values: number[]) =>
  values.reduce((sum, value) => sum + value, 0) / (values.length || 1)

/** How sure it is that a frame is blurry, 0 to 1. */
function blur({ sharpness }: FrameAnalysis): number {
  return sharpness === null ? 0 : Math.max(0, 1 - sharpness / BLUR_LIMIT)
}

/** Combine what was seen in each frame into one description of the clip. */
export function describeClip(
  clip: Pick<VideoClip, 'filename' | 'size'>,
  frames: FrameAnalysis[]
): ClipInsight {
  const confidence = (id: string) => frames.map(f => f.confidences[id] ?? 0)
  const ids = new Set(frames.flatMap(f => Object.keys(f.confidences)))

  const tags: ClipTag[] = [...ids]
    .filter(id => !NOT_CONTENT.has(id))
    // Something seen clearly in one frame is in the clip.
    .map(id => ({ id, confidence: Math.max(...confidence(id)) }))
    .filter(tag => tag.confidence >= LIKELY)
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, MAX_TAGS)

  // One soft frame is a camera move. A blurry clip is blurry throughout.
  const blurry = Math.min(...frames.map(blur))
  const flaws: ClipTag[] =
    blurry >= LIKELY ? [{ id: BLURRY, confidence: blurry }] : []

  const vector = meanEmbedding(
    frames.flatMap(frame => (frame.embedding ? [frame.embedding] : []))
  )
  const sharp = mean(frames.map(f => f.sharpness ?? 0))
  const appeal = mean(
    frames.map(f => (f.scores ? (f.scores.keeper + f.scores.aesthetic) / 2 : 0))
  )

  return {
    key: clipKey(clip),
    model: frames[0]?.model ?? '',
    tags,
    flaws,
    quality: (sharp + appeal) / 2,
    embedding: encodeEmbedding(vector),
    destination: null,
    vector,
  }
}

/** "group_shot" → "group shot". The model only names things in English. */
export function tagName(id: string): string {
  return id.replaceAll('_', ' ')
}

/** Whether every word typed appears in the file name or in a tag. */
export function matchesSearch(
  search: string,
  filename: string,
  insight: ClipInsight | undefined
): boolean {
  const seen = insight ? [...insight.tags, ...insight.flaws] : []
  const text = [filename, ...seen.map(tag => tagName(tag.id))]
    .join(' ')
    .toLowerCase()
  return search
    .toLowerCase()
    .split(/\s+/)
    .every(word => text.includes(word))
}
