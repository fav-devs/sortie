import { beforeEach, describe, expect, it, vi } from 'vitest'
import { open } from '@tauri-apps/plugin-dialog'
import { queryClient } from '@/lib/query-client'
import { commands } from '@/lib/tauri-bindings'
import { useOrganizerStore } from '@/store/organizer-store'
import { clip } from '@/test/organizer-fixtures'
import { organizerConfigQuery } from './config-query'
import {
  openFolder,
  pickFolder,
  sortClips,
  sortCurrentClip,
  undoDecision,
} from './session'

vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }))

const queue = () => useOrganizerStore.getState().clips.map(c => c.id)

describe('organizer session', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    queryClient.clear()
    useOrganizerStore.getState().reset()
    useOrganizerStore.getState().setClips([clip('a'), clip('b'), clip('c')])
  })

  it('moves the file, then takes the clip out of the queue', async () => {
    vi.mocked(commands.processClip).mockResolvedValueOnce({
      status: 'ok',
      data: '/card/A-Roll/a.mp4',
    })
    await sortCurrentClip('right')

    expect(commands.processClip).toHaveBeenCalledWith(clip('a'), {
      type: 'Move',
      target: 'A-Roll',
    })
    expect(queue()).toEqual(['b', 'c'])
    expect(useOrganizerStore.getState().leaving).toBeNull()
  })

  it('ignores a second decision while a file is moving', async () => {
    await Promise.all([sortCurrentClip('right'), sortCurrentClip('down')])
    expect(commands.processClip).toHaveBeenCalledTimes(1)
    expect(queue()).toEqual(['b', 'c'])
  })

  it('keeps the clip when the file could not be moved', async () => {
    vi.mocked(commands.processClip).mockResolvedValueOnce({
      status: 'error',
      error: 'disk full',
    })
    await sortCurrentClip('right')

    const state = useOrganizerStore.getState()
    expect(queue()).toEqual(['a', 'b', 'c'])
    expect(state.undoStack).toHaveLength(0)
    expect(state.leaving).toBeNull()
  })

  it('undoes on disk first, using where the file is now', async () => {
    vi.mocked(commands.processClip).mockResolvedValueOnce({
      status: 'ok',
      data: '/card/A-Roll/a (2).mp4',
    })
    await sortCurrentClip('right')
    await undoDecision()

    expect(commands.undoAction).toHaveBeenCalledWith(
      '/card/A-Roll/a (2).mp4',
      '/card/a.mp4'
    )
    expect(queue()).toEqual(['a', 'b', 'c'])
  })

  it('keeps the decision when the file could not be put back', async () => {
    await sortCurrentClip('right')
    vi.mocked(commands.undoAction).mockResolvedValueOnce({
      status: 'error',
      error: 'missing',
    })
    await undoDecision()

    expect(queue()).toEqual(['b', 'c'])
    expect(useOrganizerStore.getState().undoStack).toHaveLength(1)
  })

  it('keeps the current session when a folder cannot be opened', async () => {
    vi.mocked(commands.loadVideos).mockResolvedValueOnce({
      status: 'error',
      error: 'Path is not a directory',
    })
    await openFolder('/gone')
    expect(queue()).toEqual(['a', 'b', 'c'])
    expect(useOrganizerStore.getState().isLoading).toBe(false)
  })

  it('loads the picked folder and lists it first in recent folders', async () => {
    const saved = {
      swipe: {
        up: { type: 'Skip' as const },
        down: { type: 'Delete' as const },
        left: { type: 'Move' as const, target: 'Interviews' },
        right: { type: 'Move' as const, target: 'Drone' },
      },
      recent_folders: ['/one', '/two', '/three', '/four', '/five'],
    }
    vi.mocked(commands.loadOrganizerConfig).mockResolvedValueOnce({
      status: 'ok',
      data: saved,
    })
    vi.mocked(open).mockResolvedValueOnce('/two')
    vi.mocked(commands.loadVideos).mockResolvedValueOnce({
      status: 'ok',
      data: [clip('d')],
    })
    await pickFolder()

    expect(queue()).toEqual(['d'])
    // Swipe settings read from disk survive, even if nothing had loaded them yet.
    expect(commands.saveOrganizerConfig).toHaveBeenCalledWith({
      swipe: saved.swipe,
      recent_folders: ['/two', '/one', '/three', '/four', '/five'],
    })
  })

  it('does not overwrite settings that could not be read', async () => {
    queryClient.setQueryDefaults(organizerConfigQuery.queryKey, {
      retry: false,
    })
    vi.mocked(commands.loadOrganizerConfig).mockResolvedValueOnce({
      status: 'error',
      error: 'Failed to parse config',
    })
    vi.mocked(commands.loadVideos).mockResolvedValueOnce({
      status: 'ok',
      data: [clip('d')],
    })
    await openFolder('/card')

    expect(queue()).toEqual(['d'])
    expect(commands.saveOrganizerConfig).not.toHaveBeenCalled()
  })

  it('sorts a batch, keeping the clip on stage and any that fail', async () => {
    useOrganizerStore.getState().selectClip(1)
    vi.mocked(commands.processClip)
      .mockResolvedValueOnce({ status: 'ok', data: '/card/A-Roll/a.mp4' })
      .mockResolvedValueOnce({ status: 'error', error: 'disk full' })
    const onProgress = vi.fn()
    await sortClips(
      [
        { clip: clip('a'), direction: 'right' },
        { clip: clip('c'), direction: 'left' },
      ],
      onProgress
    )

    const state = useOrganizerStore.getState()
    expect(queue()).toEqual(['b', 'c'])
    expect(state.clips[state.currentIndex]?.id).toBe('b')
    expect(state.undoStack.map(e => e.currentPath)).toEqual([
      '/card/A-Roll/a.mp4',
    ])
    expect(onProgress).toHaveBeenLastCalledWith(2)
  })
})
