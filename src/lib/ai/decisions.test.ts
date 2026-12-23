import { describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_AI_SETTINGS,
  DEFAULT_ORGANIZER_CONFIG,
} from '@/lib/organizer/config'
import { commands } from '@/lib/tauri-bindings'
import { askDecision, decisionQuestion } from './decisions'

const { swipe } = DEFAULT_ORGANIZER_CONFIG
const ai = { ...DEFAULT_AI_SETTINGS, enabled: true, decisions: true }

describe('decisionQuestion', () => {
  it('offers each folder once, without trash or skip', () => {
    const question = decisionQuestion(
      { ...swipe, up: { type: 'Move', target: 'A-Roll' } },
      { ...ai, descriptions: { 'Move:A-Roll': ' Interviews ' } }
    )
    expect(question?.options).toEqual([
      { destination: 'Move:B-Roll', name: 'B-Roll', description: null },
      { destination: 'Move:A-Roll', name: 'A-Roll', description: 'Interviews' },
    ])
  })

  it('tells folders with the same name apart', () => {
    const question = decisionQuestion(
      {
        ...swipe,
        left: { type: 'Move', target: '/one/Day 1' },
        right: { type: 'Move', target: '/two/Day 1' },
      },
      ai
    )
    expect(question?.options.map(option => option.name)).toEqual([
      'Day 1',
      '/two/Day 1',
    ])
  })

  it('has nothing to ask while off or without folders', () => {
    expect(decisionQuestion(swipe, { ...ai, decisions: false })).toBeNull()
    expect(decisionQuestion(swipe, { ...ai, enabled: false })).toBeNull()
    const skip = { type: 'Skip' } as const
    expect(
      decisionQuestion({ up: skip, down: skip, left: skip, right: skip }, ai)
    ).toBeNull()
  })
})

describe('askDecision', () => {
  const question = decisionQuestion(swipe, ai)
  if (!question) throw new Error('No question')

  it.each([
    [[0.1, 0.8], 'Move:A-Roll', 0.8],
    [[0.2, 0.1], null, 0.7],
  ])('%j → %s', async (data, destination, confidence) => {
    vi.mocked(commands.chooseFolder).mockResolvedValueOnce({
      status: 'ok',
      data,
    })
    const decision = await askDecision(question, [])
    expect(decision.destination).toBe(destination)
    expect(decision.confidence).toBeCloseTo(confidence)
  })
})
