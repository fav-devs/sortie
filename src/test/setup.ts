import '@testing-library/jest-dom'
import { vi } from 'vitest'

// Mock matchMedia for tests
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(), // deprecated
    removeListener: vi.fn(), // deprecated
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
})

// jsdom has no layout, so it lacks these
vi.stubGlobal(
  'IntersectionObserver',
  vi.fn(function () {
    return { observe: vi.fn(), disconnect: vi.fn() }
  })
)
Element.prototype.scrollIntoView = vi.fn()

// Mock Tauri APIs for tests
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn().mockResolvedValue(() => {
    // Mock unlisten function
  }),
}))

vi.mock('@tauri-apps/plugin-updater', () => ({
  check: vi.fn().mockResolvedValue(null),
}))

// Mock typed Tauri bindings (tauri-specta generated)
vi.mock('@/lib/tauri-bindings', () => ({
  commands: {
    greet: vi.fn().mockResolvedValue('Hello, test!'),
    loadPreferences: vi
      .fn()
      .mockResolvedValue({ status: 'ok', data: { theme: 'system' } }),
    savePreferences: vi.fn().mockResolvedValue({ status: 'ok', data: null }),
    sendNativeNotification: vi
      .fn()
      .mockResolvedValue({ status: 'ok', data: null }),
    saveEmergencyData: vi.fn().mockResolvedValue({ status: 'ok', data: null }),
    loadEmergencyData: vi.fn().mockResolvedValue({ status: 'ok', data: null }),
    cleanupOldRecoveryFiles: vi
      .fn()
      .mockResolvedValue({ status: 'ok', data: 0 }),
    loadVideos: vi.fn().mockResolvedValue({ status: 'ok', data: [] }),
    loadOrganizerConfig: vi.fn().mockResolvedValue({
      status: 'ok',
      data: {
        swipe: {
          up: { type: 'Skip' },
          down: { type: 'Delete' },
          left: { type: 'Move', target: 'B-Roll' },
          right: { type: 'Move', target: 'A-Roll' },
        },
        recent_folders: [],
        ai: {
          enabled: false,
          decisions: false,
          server_url: 'http://127.0.0.1:8080',
          descriptions: {},
        },
      },
    }),
    saveOrganizerConfig: vi
      .fn()
      .mockResolvedValue({ status: 'ok', data: null }),
    processClip: vi.fn().mockResolvedValue({ status: 'ok', data: '/sorted' }),
    undoAction: vi.fn().mockResolvedValue({ status: 'ok', data: null }),
    loadClipLibrary: vi.fn().mockResolvedValue({ status: 'ok', data: [] }),
    saveClipLibrary: vi.fn().mockResolvedValue({ status: 'ok', data: null }),
    checkDecisionModel: vi
      .fn()
      .mockResolvedValue({ status: 'ok', data: 'd1-test' }),
    chooseFolder: vi.fn().mockResolvedValue({ status: 'ok', data: [1, 0] }),
  },
  unwrapResult: vi.fn((result: { status: string; data?: unknown }) => {
    if (result.status === 'ok') return result.data
    throw result
  }),
}))
