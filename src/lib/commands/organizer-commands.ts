import {
  FolderOpen,
  ListChecks,
  Keyboard,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react'
import { pickFolder, undoDecision } from '@/lib/organizer/session'
import { useAiStore } from '@/store/ai-store'
import { useOrganizerStore } from '@/store/organizer-store'
import { useUIStore } from '@/store/ui-store'
import type { AppCommand } from './types'

export const organizerCommands: AppCommand[] = [
  {
    id: 'organizer.openFolder',
    labelKey: 'commands.organizerOpenFolder.label',
    descriptionKey: 'commands.organizerOpenFolder.description',
    icon: FolderOpen,
    group: 'organizer',
    shortcut: 'CmdOrCtrl+O',
    keywords: ['open', 'folder', 'import', 'video'],
    execute: pickFolder,
  },
  {
    id: 'organizer.undo',
    labelKey: 'commands.organizerUndo.label',
    descriptionKey: 'commands.organizerUndo.description',
    icon: RotateCcw,
    group: 'organizer',
    shortcut: 'CmdOrCtrl+Z',
    keywords: ['undo', 'revert', 'restore', 'sortie'],
    isAvailable: () => useOrganizerStore.getState().undoStack.length > 0,
    execute: () => undoDecision(),
  },
  {
    id: 'organizer.reviewSkipped',
    labelKey: 'commands.organizerReviewSkipped.label',
    descriptionKey: 'commands.organizerReviewSkipped.description',
    icon: Redo2,
    group: 'organizer',
    keywords: ['skip', 'review', 'again', 'sortie'],
    isAvailable: () =>
      useOrganizerStore
        .getState()
        .undoStack.some(entry => entry.action.type === 'Skip'),
    execute: () => useOrganizerStore.getState().reviewSkipped(),
  },
  {
    id: 'organizer.batchSort',
    labelKey: 'commands.organizerBatchSort.label',
    descriptionKey: 'commands.organizerBatchSort.description',
    icon: ListChecks,
    group: 'organizer',
    keywords: ['ai', 'suggest', 'batch', 'automatic', 'sortie'],
    isAvailable: () =>
      useAiStore.getState().status === 'ready' &&
      useOrganizerStore.getState().clips.length > 0,
    execute: () => useUIStore.getState().setBatchSortOpen(true),
  },
  {
    id: 'organizer.openSettings',
    labelKey: 'commands.organizerSettings.label',
    descriptionKey: 'commands.organizerSettings.description',
    icon: SlidersHorizontal,
    group: 'organizer',
    shortcut: 'CmdOrCtrl+.',
    keywords: ['organizer', 'settings', 'swipe', 'sortie'],
    execute: () => {
      useUIStore.getState().setOrganizerSettingsOpen(true)
    },
  },
  {
    id: 'organizer.toggleShortcuts',
    labelKey: 'commands.organizerShortcuts.label',
    descriptionKey: 'commands.organizerShortcuts.description',
    icon: Keyboard,
    group: 'organizer',
    shortcut: '?',
    keywords: ['keyboard', 'shortcuts', 'help', 'sortie'],
    execute: () => {
      useUIStore.getState().toggleOrganizerShortcutsHelp()
    },
  },
]
