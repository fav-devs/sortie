import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, renderHook } from '@testing-library/react'
import { useOrganizerKeyboard } from './useOrganizerKeyboard'

const handlers = {
  onSwipeDirection: vi.fn(),
  onAcceptSuggestion: vi.fn(),
  onTogglePlayPause: vi.fn(),
  onSeekBy: vi.fn(),
  onStepFrame: vi.fn(),
  onToggleMuted: vi.fn(),
  onSetPlaybackRate: vi.fn(),
  onUndo: vi.fn(),
  onOpenFolder: vi.fn(),
  onOpenSettings: vi.fn(),
  onToggleShortcutsHelp: vi.fn(),
}

const press = (key: string, init: KeyboardEventInit = {}, target?: Element) =>
  fireEvent.keyDown(target ?? document.body, { key, ...init })

describe('useOrganizerKeyboard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    renderHook(() => useOrganizerKeyboard(handlers))
  })
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('sorts with the arrow keys', () => {
    press('ArrowLeft')
    press('ArrowDown')
    expect(handlers.onSwipeDirection.mock.calls).toEqual([['left'], ['down']])
  })

  it('accepts a suggestion with Enter, except on a focused button', () => {
    press('Enter')
    document.body.innerHTML = '<button>x</button>'
    press('Enter', {}, document.querySelector('button') ?? undefined)
    expect(handlers.onAcceptSuggestion).toHaveBeenCalledTimes(1)
  })

  it.each(['dialog', 'listbox', 'menu'])(
    'never moves files while a %s is open',
    role => {
      document.body.innerHTML = `<div role="${role}" data-state="open"><button>x</button></div>`
      press('ArrowRight', {}, document.querySelector('button') ?? undefined)
      press('z')
      expect(handlers.onSwipeDirection).not.toHaveBeenCalled()
      expect(handlers.onUndo).not.toHaveBeenCalled()
    }
  )

  it('ignores a held arrow key and arrows with modifiers', () => {
    press('ArrowRight', { repeat: true })
    press('ArrowRight', { metaKey: true })
    press('ArrowRight', { altKey: true })
    press('ArrowRight', { shiftKey: true })
    expect(handlers.onSwipeDirection).not.toHaveBeenCalled()
  })

  it('leaves sidebar shortcuts alone', () => {
    press('1', { metaKey: true })
    expect(handlers.onSetPlaybackRate).not.toHaveBeenCalled()
    press('1')
    expect(handlers.onSetPlaybackRate).toHaveBeenCalledWith(0.25)
  })

  it('lets a focused button handle Space', () => {
    document.body.innerHTML = '<button>Undo</button>'
    press(' ', {}, document.querySelector('button') ?? undefined)
    expect(handlers.onTogglePlayPause).not.toHaveBeenCalled()
    press(' ')
    expect(handlers.onTogglePlayPause).toHaveBeenCalledTimes(1)
  })

  it('closes the help dialog with the key that opened it', () => {
    document.body.innerHTML =
      '<div role="dialog" data-state="open" data-shortcuts-help></div>'
    press('?')
    expect(handlers.onToggleShortcutsHelp).toHaveBeenCalledTimes(1)
  })
})
