/**
 * Asks a decision model such as LiquidAI/d1-2B which folder a clip belongs in.
 * It goes by the folder's name and description, so it can help before the
 * first clip is sorted. The model runs on this computer in llama-server.
 */
import type { TFunction } from 'i18next'
import { SWIPE_DIRECTIONS } from '@/lib/organizer/config'
import { destinationKey, folderName } from '@/lib/organizer/destinations'
import {
  commands,
  type AiSettings,
  type DecisionError,
  type DecisionOption,
  type SwipeConfig,
} from '@/lib/tauri-bindings'

/** What to ask. The same for every clip until the settings change. */
export interface DecisionQuestion {
  /** Changes when an earlier answer no longer counts. */
  id: string
  serverUrl: string
  options: (DecisionOption & { destination: string })[]
}

export interface Decision {
  /** The question this answers. */
  question: string
  /** Destination key, or null when no folder fits. */
  destination: string | null
  /** 0 to 1. */
  confidence: number
}

/** Null when the decision model is off or there is no folder to choose. */
export function decisionQuestion(
  swipe: SwipeConfig,
  { enabled, decisions, server_url, descriptions }: AiSettings
): DecisionQuestion | null {
  if (!enabled || !decisions) return null

  const options: DecisionQuestion['options'] = []
  for (const direction of SWIPE_DIRECTIONS) {
    const action = swipe[direction]
    const destination = destinationKey(action)
    if (action.type !== 'Move') continue
    if (options.some(option => option.destination === destination)) continue
    // Folders on two drives can share a name. The model needs to tell them
    // apart, and so does the answer.
    const folder = folderName(action.target)
    const name = options.some(option => option.name === folder)
      ? action.target
      : folder
    const description = descriptions[destination]?.trim() || null
    options.push({ destination, name, description })
  }
  if (options.length === 0) return null

  return {
    id: JSON.stringify([server_url, options]),
    serverUrl: server_url,
    options,
  }
}

/** Carries the typed reason through a throw. */
export class DecisionFailure extends Error {
  constructor(readonly reason: DecisionError) {
    super(reason.type)
    this.name = 'DecisionFailure'
  }
}

/** Whether a suitable model is running, and its name. */
export function checkDecisionModel(serverUrl: string) {
  return commands.checkDecisionModel(serverUrl)
}

export async function askDecision(
  { id, serverUrl, options }: DecisionQuestion,
  frames: string[]
): Promise<Decision> {
  const result = await commands.chooseFolder(
    serverUrl,
    frames,
    options.map(({ name, description }) => ({ name, description }))
  )
  if (result.status === 'error') throw new DecisionFailure(result.error)

  const confidence = Math.max(...result.data)
  const noneFits = 1 - result.data.reduce((sum, value) => sum + value, 0)
  const option = options[result.data.indexOf(confidence)]
  return noneFits > confidence || !option
    ? { question: id, destination: null, confidence: noneFits }
    : { question: id, destination: option.destination, confidence }
}

export function decisionErrorText(error: DecisionError, t: TFunction): string {
  return t(`ai.decisions.error.${error.type}`, {
    message: error.type === 'Failed' ? error.message : '',
  })
}
