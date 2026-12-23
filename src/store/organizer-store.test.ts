import { beforeEach, describe, expect, it } from 'vitest'
import type { SwipeAction } from '@/lib/tauri-bindings'
import { clip } from '@/test/organizer-fixtures'
import { useOrganizerStore } from './organizer-store'

const skipAction: SwipeAction = { type: 'Skip' }

describe('organizer store', () => {
  beforeEach(() => {
    useOrganizerStore.setState({
      clips: [],
      currentIndex: 0,
      processedCount: 0,
      undoStack: [],
      playbackRate: 1,
    })
  })

  it('sets clips and resets queue state', () => {
    useOrganizerStore.getState().setClips([clip('a'), clip('b')])
    const state = useOrganizerStore.getState()
    expect(state.clips).toHaveLength(2)
    expect(state.currentIndex).toBe(0)
    expect(state.processedCount).toBe(0)
    expect(state.undoStack).toHaveLength(0)
  })

  it('applies a decision by removing current clip and pushing undo entry', () => {
    const store = useOrganizerStore.getState()
    store.setClips([clip('a'), clip('b')])

    const entry = useOrganizerStore
      .getState()
      .applyDecision(skipAction, '/tmp/processed/a.mp4')
    const state = useOrganizerStore.getState()

    expect(entry).not.toBeNull()
    expect(state.clips.map(c => c.id)).toEqual(['b'])
    expect(state.currentIndex).toBe(0)
    expect(state.processedCount).toBe(1)
    expect(state.undoStack).toHaveLength(1)
    expect(state.undoStack[0]?.currentPath).toBe('/tmp/processed/a.mp4')
  })

  it('undoes last decision and restores clip to original position', () => {
    const store = useOrganizerStore.getState()
    store.setClips([clip('a'), clip('b'), clip('c')])
    store.applyDecision(skipAction, '/tmp/processed/a.mp4') // removes a
    store.applyDecision(skipAction, '/tmp/processed/b.mp4') // removes b

    const undone = useOrganizerStore.getState().undo()
    const state = useOrganizerStore.getState()

    expect(undone).not.toBeNull()
    if (!undone) {
      throw new Error('Expected an undo entry')
    }

    expect(undone.clip.id).toBe('b')
    expect(state.clips.map(c => c.id)).toEqual(['b', 'c'])
    expect(state.currentIndex).toBe(0)
    expect(state.processedCount).toBe(1)

    expect(state.undoStack).toHaveLength(1)
  })

  it('puts back any sorted clip, not only the last one', () => {
    const store = useOrganizerStore.getState()
    store.setClips([clip('a'), clip('b'), clip('c')])
    store.applyDecision(skipAction, '/card/a.mp4')
    store.applyDecision(skipAction, '/card/b.mp4')

    expect(store.undo(0)?.clip.id).toBe('a')
    const state = useOrganizerStore.getState()
    expect(state.clips.map(c => c.id)).toEqual(['a', 'c'])
    expect(state.clips[state.currentIndex]?.id).toBe('a')
    expect(state.undoStack.map(e => e.clip.id)).toEqual(['b'])
    expect(state.processedCount).toBe(1)
  })

  it('returns to earlier clips after sorting the last one in the list', () => {
    const store = useOrganizerStore.getState()
    store.setClips([clip('a'), clip('b'), clip('c')])
    store.selectClip(2)
    store.applyDecision(skipAction, '/card/c.mp4')

    const state = useOrganizerStore.getState()
    expect(state.clips[state.currentIndex]?.id).toBe('a')
  })

  it('does not change clip while one is being moved', () => {
    const store = useOrganizerStore.getState()
    store.setClips([clip('a'), clip('b')])
    store.setLeaving('left')
    store.selectClip(1)
    expect(useOrganizerStore.getState().currentIndex).toBe(0)
  })

  it('queues skipped clips again and keeps the other decisions', () => {
    const store = useOrganizerStore.getState()
    store.setClips([clip('a'), clip('b'), clip('c')])
    store.applyDecision(skipAction, '/card/a.mp4')
    store.applyDecision({ type: 'Delete' }, '/card/_Trash/b.mp4')
    store.applyDecision(skipAction, '/card/c.mp4')
    store.reviewSkipped()

    const state = useOrganizerStore.getState()
    expect(state.clips.map(c => c.id)).toEqual(['a', 'c'])
    expect(state.undoStack.map(e => e.clip.id)).toEqual(['b'])
    expect(state.processedCount).toBe(1)
  })
})
