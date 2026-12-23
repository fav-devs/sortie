/**
 * Looks at every clip in the background, the one on stage first. One clip at
 * a time, so playback stays smooth.
 */
import { logger } from '@/lib/logger'
import { destinationKey } from '@/lib/organizer/destinations'
import { DEFAULT_AI_SETTINGS } from '@/lib/organizer/config'
import { getOrganizerConfig } from '@/lib/organizer/config-query'
import type { VideoClip } from '@/lib/tauri-bindings'
import { useAiStore } from '@/store/ai-store'
import { useOrganizerStore } from '@/store/organizer-store'
import {
  askDecision,
  DecisionFailure,
  decisionQuestion,
  type DecisionQuestion,
} from './decisions'
import { loadEye, lookAt, unloadEye } from './eye'
import { sampleFrames, toJpeg } from './frames'
import { clipKey, describeClip, type FrameAnalysis } from './insight'
import { loadLibrary, scheduleSave } from './library'

interface Job {
  clip: VideoClip
  /** Where the file is now, which differs from clip.path once sorted. */
  path: string
  /** Set when the decision model has yet to answer for this clip. */
  question: DecisionQuestion | null
}

let running = false
let current: { key: string; abort: AbortController } | null = null
let wake: (() => void) | null = null

/** What to ask the decision model. Null while it is off or not answering. */
function currentQuestion(): DecisionQuestion | null {
  if (useAiStore.getState().decisionError) return null
  const { swipe, ai } = getOrganizerConfig()
  return decisionQuestion(swipe, ai ?? DEFAULT_AI_SETTINGS)
}

/** The clip on stage, then the ones after it, then clips already sorted. */
function nextJob(): Job | null {
  const { clips, currentIndex, undoStack } = useOrganizerStore.getState()
  const { insights, unreadable, decisions } = useAiStore.getState()
  const question = currentQuestion()
  const isNew = (clip: VideoClip) => {
    const key = clipKey(clip)
    return !insights[key] && !unreadable[key]
  }
  const isUndecided = (clip: VideoClip) => {
    const key = clipKey(clip)
    return (
      question !== null &&
      !unreadable[key] &&
      decisions[key]?.question !== question.id
    )
  }

  const upcoming = [
    ...clips.slice(currentIndex),
    ...clips.slice(0, currentIndex),
  ].find(clip => isNew(clip) || isUndecided(clip))
  if (upcoming) {
    return {
      clip: upcoming,
      path: upcoming.path,
      question: isUndecided(upcoming) ? question : null,
    }
  }

  // Sorted faster than it could be looked at. Still worth learning from.
  const sorted = undoStack.filter(entry => isNew(entry.clip)).at(-1)
  return sorted
    ? { clip: sorted.clip, path: sorted.currentPath, question: null }
    : null
}

async function describe(clip: VideoClip, frames: ImageData[]): Promise<void> {
  const eye = await loadEye(() => undefined)
  const analyses: FrameAnalysis[] = []
  for (const frame of frames) {
    if (!running) return
    analyses.push(await lookAt(eye, frame))
  }
  const insight = describeClip(clip, analyses)
  // The clip may have been sorted or put back while it was being looked at.
  const entry = useOrganizerStore
    .getState()
    .undoStack.find(e => clipKey(e.clip) === insight.key)
  useAiStore.getState().addInsight({
    ...insight,
    destination: entry ? destinationKey(entry.action) : null,
  })
  scheduleSave()
}

/** A server that stops answering must not stop the rest of the analysis. */
async function decide(
  key: string,
  question: DecisionQuestion,
  frames: ImageData[]
): Promise<void> {
  const { addDecision, setDecisionError } = useAiStore.getState()
  try {
    addDecision(key, await askDecision(question, frames.map(toJpeg)))
  } catch (error) {
    logger.warn('The decision model did not answer', { error: String(error) })
    setDecisionError(
      error instanceof DecisionFailure
        ? error.reason
        : { type: 'Failed', message: String(error) }
    )
  }
}

async function look({ clip, path, question }: Job): Promise<void> {
  const key = clipKey(clip)
  const abort = new AbortController()
  current = { key, abort }
  try {
    const frames = await sampleFrames(path, abort.signal)
    if (!useAiStore.getState().insights[key]) await describe(clip, frames)
    if (running && question) await decide(key, question, frames)
  } catch (error) {
    if (abort.signal.aborted) return
    logger.warn('Could not analyse clip', {
      clip: clip.filename,
      error: String(error),
    })
    useAiStore.getState().markUnreadable(key)
  } finally {
    current = null
  }
}

async function run(): Promise<void> {
  while (running) {
    // A file that is moving must not be opened.
    const job = useOrganizerStore.getState().leaving ? null : nextJob()
    if (job) await look(job)
    else await new Promise<void>(resolve => (wake = resolve))
  }
}

/** Look again for something to do. */
function resume(): void {
  wake?.()
  wake = null
}

useOrganizerStore.subscribe(resume)

/** Ask the decision model again, after a failure or changed settings. */
export function retryDecisions(): void {
  useAiStore.getState().setDecisionError(null)
  resume()
}

/** Close a clip's file before moving it. It is looked at again afterwards. */
export function releaseClip(clip: VideoClip): void {
  if (current?.key === clipKey(clip)) current.abort.abort()
}

/** Load the model, downloading it the first time, and start looking. */
export async function startAnalysis(): Promise<void> {
  if (running) return
  running = true
  const { setStatus, setProgress } = useAiStore.getState()
  setProgress(0)
  setStatus('loading')
  try {
    await loadLibrary()
    await loadEye(fraction => useAiStore.getState().setProgress(fraction))
  } catch (error) {
    logger.error('Failed to start clip analysis', { error: String(error) })
    if (running) {
      running = false
      setStatus(
        'failed',
        error instanceof Error ? error.message : String(error)
      )
    }
    return
  }
  // Turned off while the model was still downloading.
  if (!running) {
    await unloadEye()
    return
  }
  setStatus('ready')
  void run()
}

export async function stopAnalysis(): Promise<void> {
  if (!running) return
  running = false
  current?.abort.abort()
  resume()
  useAiStore.getState().setStatus('off')
  await unloadEye()
}
