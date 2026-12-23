/**
 * Embeddings are lists of numbers where similar pictures point the same way.
 * On disk each one is a signed byte per number, which keeps the library small
 * and changes similarity by less than one percent.
 */
export type Embedding = Float32Array

/** Scaled to length 1, so a dot product is a cosine similarity. */
function normalize(values: Float32Array): Embedding {
  const length = Math.hypot(...values)
  return length > 0 ? values.map(value => value / length) : values
}

/** Direction of the average of several embeddings. */
export function meanEmbedding(embeddings: Embedding[]): Embedding {
  const sum = new Float32Array(embeddings[0]?.length ?? 0)
  for (const embedding of embeddings) {
    embedding.forEach((value, i) => (sum[i] = (sum[i] ?? 0) + value))
  }
  return normalize(sum)
}

/** 1 for the same picture, around 0 for unrelated ones. */
export function similarity(a: Embedding, b: Embedding): number {
  if (a.length !== b.length) return 0
  let sum = 0
  for (let i = 0; i < a.length; i++) sum += (a[i] ?? 0) * (b[i] ?? 0)
  return sum
}

export function encodeEmbedding(embedding: Embedding): string {
  const peak = embedding.reduce((max, v) => Math.max(max, Math.abs(v)), 0) || 1
  const bytes = Uint8Array.from(embedding, v => Math.round((v / peak) * 127))
  return btoa(String.fromCharCode(...bytes))
}

export function decodeEmbedding(encoded: string): Embedding {
  const bytes = Int8Array.from(atob(encoded), char => char.charCodeAt(0))
  return normalize(Float32Array.from(bytes))
}
