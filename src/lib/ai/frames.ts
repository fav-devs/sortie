import { convertFileSrc } from '@tauri-apps/api/core'

/**
 * Where in a clip to look. The first and last moments are often handling, and
 * every frame costs a few seconds of work.
 */
const POSITIONS = [0.25, 0.7]
/** Shorter clips barely change, so one frame says as much as two. */
const SHORT_CLIP_SECONDS = 2
/** Large enough to judge focus, small enough to copy quickly. */
const MAX_EDGE = 1280
const TIMEOUT_MS = 15_000
/** The decision model reads small pictures about as well, and much faster. */
const SMALL_EDGE = 512

/** Resolves on `event`. Rejects if the video fails, stalls or is cancelled. */
function once(
  video: HTMLVideoElement,
  event: 'loadeddata' | 'seeked',
  signal: AbortSignal
): Promise<void> {
  return new Promise((resolve, reject) => {
    const settle = (finish: () => void) => () => {
      clearTimeout(timer)
      video.removeEventListener(event, onEvent)
      video.removeEventListener('error', onError)
      signal.removeEventListener('abort', onAbort)
      finish()
    }
    const onEvent = settle(resolve)
    const onError = settle(() => reject(new Error('The clip cannot be read')))
    const onAbort = settle(() => reject(new Error('Cancelled')))
    const timer = setTimeout(
      settle(() => reject(new Error('The clip took too long to load'))),
      TIMEOUT_MS
    )
    video.addEventListener(event, onEvent)
    video.addEventListener('error', onError)
    signal.addEventListener('abort', onAbort)
    if (signal.aborted) onAbort()
  })
}

/**
 * Still frames from a clip, read through a video element that never appears
 * on screen. The file is released before this returns, because Windows does
 * not move a file that is still open.
 */
export async function sampleFrames(
  path: string,
  signal: AbortSignal
): Promise<ImageData[]> {
  const video = document.createElement('video')
  // Without this the canvas counts as cross-origin and refuses to be read.
  video.crossOrigin = 'anonymous'
  video.muted = true
  video.preload = 'auto'

  try {
    const loaded = once(video, 'loadeddata', signal)
    video.src = convertFileSrc(path)
    await loaded

    const scale = Math.min(
      1,
      MAX_EDGE / Math.max(video.videoWidth, video.videoHeight, 1)
    )
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context || canvas.width === 0) throw new Error('No picture in clip')

    const duration = Number.isFinite(video.duration) ? video.duration : 0
    const frames: ImageData[] = []
    for (const position of duration > SHORT_CLIP_SECONDS ? POSITIONS : [0.5]) {
      if (duration > 0) {
        const seeked = once(video, 'seeked', signal)
        video.currentTime = duration * position
        await seeked
      }
      context.drawImage(video, 0, 0, canvas.width, canvas.height)
      frames.push(context.getImageData(0, 0, canvas.width, canvas.height))
    }
    return frames
  } finally {
    video.removeAttribute('src')
    video.load()
  }
}

/** A small JPEG of a frame as a data URL. */
export function toJpeg(frame: ImageData): string {
  const full = document.createElement('canvas')
  full.width = frame.width
  full.height = frame.height
  full.getContext('2d')?.putImageData(frame, 0, 0)

  const scale = Math.min(1, SMALL_EDGE / Math.max(frame.width, frame.height))
  const small = document.createElement('canvas')
  small.width = Math.round(frame.width * scale)
  small.height = Math.round(frame.height * scale)
  small.getContext('2d')?.drawImage(full, 0, 0, small.width, small.height)
  return small.toDataURL('image/jpeg', 0.85)
}
