import type { Eye } from '@desert-ant-labs/eye'
import type { FrameAnalysis } from './insight'

/** Served by scripts/vite-eye-assets.ts, next to the app. */
const EYE_ASSETS = '/ant-web/'

/** Download size of the model, shown before the user turns analysis on. */
export const EYE_DOWNLOAD_BYTES = 85_000_000

let loading: Promise<Eye> | null = null

/**
 * The Eye vision model from Desert Ant Labs. It downloads once, is checked
 * against a pinned hash, and then runs in a web worker with no network.
 */
export function loadEye(onProgress: (fraction: number) => void): Promise<Eye> {
  loading ??= import('@desert-ant-labs/eye')
    .then(({ Eye }) =>
      // assetsUrl is passed on to the runtime but missing from the types.
      Eye.load({ assetsUrl: EYE_ASSETS, onProgress } as Parameters<
        typeof Eye.load
      >[0])
    )
    .catch((error: unknown) => {
      // Let the next attempt start again, for example once back online.
      loading = null
      throw error
    })
  return loading
}

/** Free the model's memory, about half a gigabyte. */
export async function unloadEye(): Promise<void> {
  const eye = await loading?.catch(() => null)
  loading = null
  eye?.dispose()
}

/**
 * Finding faces and choosing crops takes three times as long as everything
 * else together and says little about where a clip belongs, so it is left out.
 */
export async function lookAt(
  eye: Eye,
  frame: ImageData
): Promise<FrameAnalysis> {
  const { model, confidences, scores, embedding, details } = await eye.analyze(
    frame,
    { parts: ['photo', 'sharpness'] }
  )
  return {
    model,
    confidences,
    scores,
    embedding,
    sharpness: details?.sharpness?.score ?? null,
  }
}
