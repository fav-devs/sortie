import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_AI_SETTINGS,
  DEFAULT_ORGANIZER_CONFIG,
} from '@/lib/organizer/config'
import { organizerConfigQuery } from '@/lib/organizer/config-query'
import { queryClient } from '@/lib/query-client'
import { commands } from '@/lib/tauri-bindings'
import { useAiStore } from '@/store/ai-store'
import { useOrganizerStore } from '@/store/organizer-store'
import { clip } from '@/test/organizer-fixtures'
import {
  releaseClip,
  retryDecisions,
  startAnalysis,
  stopAnalysis,
} from './analyzer'
import { sampleFrames } from './frames'
import { clipKey } from './insight'

vi.mock('./frames', () => ({
  sampleFrames: vi.fn(),
  toJpeg: () => 'data:image/jpeg;base64,AA==',
}))
vi.mock('./eye', () => ({
  loadEye: vi.fn().mockResolvedValue({}),
  unloadEye: vi.fn().mockResolvedValue(undefined),
  lookAt: vi.fn().mockResolvedValue({
    model: 'eye@test',
    confidences: { dog: 0.9 },
    scores: null,
    embedding: Float32Array.from([1, 0]),
    sharpness: 0.8,
  }),
}))

const paths = () => vi.mocked(sampleFrames).mock.calls.map(call => call[0])
const insightFor = (id: string) =>
  useAiStore.getState().insights[clipKey(clip(id))]

describe('clip analysis', () => {
  beforeEach(async () => {
    await stopAnalysis()
    vi.clearAllMocks()
    vi.mocked(sampleFrames)
      .mockReset()
      .mockResolvedValue([{} as ImageData])
    useAiStore.setState({
      insights: {},
      unreadable: {},
      decisions: {},
      decisionError: null,
    })
    useOrganizerStore.getState().reset()
  })

  it('looks at the clip on stage first, then the rest', async () => {
    useOrganizerStore.getState().setClips([clip('a'), clip('b'), clip('c')])
    useOrganizerStore.getState().selectClip(1)
    await startAnalysis()
    await vi.waitFor(() => expect(insightFor('a')).toBeDefined())
    expect(paths()).toEqual(['/card/b.mp4', '/card/c.mp4', '/card/a.mp4'])
  })

  it('carries on after a clip it cannot read', async () => {
    vi.mocked(sampleFrames).mockRejectedValueOnce(new Error('codec'))
    useOrganizerStore.getState().setClips([clip('a'), clip('b')])
    await startAnalysis()
    await vi.waitFor(() => expect(insightFor('b')).toBeDefined())
    expect(insightFor('a')).toBeUndefined()
    expect(paths()).toHaveLength(2)
  })

  it('lets go of a clip that is about to move, then learns from it', async () => {
    vi.mocked(sampleFrames).mockImplementationOnce(
      (_, signal) =>
        new Promise((_resolve, reject) =>
          signal.addEventListener('abort', () => reject(new Error('stop')))
        )
    )
    const store = useOrganizerStore.getState()
    store.setClips([clip('a')])
    await startAnalysis()
    await vi.waitFor(() => expect(paths()).toHaveLength(1))

    store.setLeaving('right')
    releaseClip(clip('a'))
    store.applyDecision(
      { type: 'Move', target: 'A-Roll' },
      '/card/A-Roll/a.mp4'
    )

    await vi.waitFor(() =>
      expect(insightFor('a')?.destination).toBe('Move:A-Roll')
    )
    expect(paths()).toEqual(['/card/a.mp4', '/card/A-Roll/a.mp4'])
  })

  describe('with the decision model', () => {
    const describeFolder = (text: string) =>
      queryClient.setQueryData(organizerConfigQuery.queryKey, {
        ...DEFAULT_ORGANIZER_CONFIG,
        ai: {
          ...DEFAULT_AI_SETTINGS,
          enabled: true,
          decisions: true,
          descriptions: { 'Move:A-Roll': text },
        },
      })
    const decisionFor = (id: string) =>
      useAiStore.getState().decisions[clipKey(clip(id))]

    beforeEach(() => {
      describeFolder('Someone talking')
      useOrganizerStore.getState().setClips([clip('a'), clip('b')])
    })
    afterEach(() => queryClient.clear())

    it('asks once per clip, and again when a folder changes', async () => {
      await startAnalysis()
      await vi.waitFor(() => expect(decisionFor('b')).toBeDefined())
      expect(commands.chooseFolder).toHaveBeenCalledTimes(2)
      expect(commands.chooseFolder).toHaveBeenCalledWith(
        'http://127.0.0.1:8080',
        ['data:image/jpeg;base64,AA=='],
        [
          { name: 'B-Roll', description: null },
          { name: 'A-Roll', description: 'Someone talking' },
        ]
      )
      expect(decisionFor('a')).toMatchObject({ destination: 'Move:B-Roll' })

      describeFolder('Food')
      retryDecisions()
      await vi.waitFor(() =>
        expect(commands.chooseFolder).toHaveBeenCalledTimes(4)
      )
      // What the clips look like has not changed.
      const { lookAt } = await import('./eye')
      expect(lookAt).toHaveBeenCalledTimes(2)
    })

    it('stops asking a server that is gone, but still looks at clips', async () => {
      vi.mocked(commands.chooseFolder).mockResolvedValueOnce({
        status: 'error',
        error: { type: 'Unreachable' },
      })
      await startAnalysis()
      await vi.waitFor(() => expect(insightFor('b')).toBeDefined())
      expect(commands.chooseFolder).toHaveBeenCalledTimes(1)
      expect(useAiStore.getState().decisionError).toEqual({
        type: 'Unreachable',
      })

      retryDecisions()
      await vi.waitFor(() => expect(decisionFor('b')).toBeDefined())
      expect(useAiStore.getState().decisionError).toBeNull()
    })
  })

  it('reports why it could not start', async () => {
    const { loadEye } = await import('./eye')
    vi.mocked(loadEye).mockRejectedValueOnce(new Error('offline'))
    await startAnalysis()
    expect(useAiStore.getState()).toMatchObject({
      status: 'failed',
      error: 'offline',
    })
  })

  it('never saves over a library it could not read', async () => {
    vi.resetModules()
    const analyzer = await import('./analyzer')
    vi.mocked(commands.loadClipLibrary).mockResolvedValueOnce({
      status: 'error',
      error: 'damaged',
    })
    await analyzer.startAnalysis()
    const { scheduleSave } = await import('./library')
    vi.useFakeTimers()
    scheduleSave()
    await vi.runAllTimersAsync()
    vi.useRealTimers()
    expect(commands.saveClipLibrary).not.toHaveBeenCalled()
  })
})
