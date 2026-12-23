import { useTranslation } from 'react-i18next'
import {
  FolderOpen,
  Keyboard,
  PanelLeft,
  PanelRight,
  Settings,
  SlidersHorizontal,
  Undo2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ToolButton } from '@/components/organizer/ToolButton'
import { useIsMacOS } from '@/hooks/use-platform'
import { executeCommand, useCommandContext } from '@/lib/commands'
import { folderName } from '@/lib/organizer/destinations'
import { pickFolder, undoDecision } from '@/lib/organizer/session'
import { useOrganizerStore } from '@/store/organizer-store'
import { useUIStore } from '@/store/ui-store'

/**
 * Left-side toolbar actions (sidebar toggle, current folder).
 * Place this after window controls on macOS, or at the start on Windows/Linux.
 */
export function TitleBarLeftActions() {
  const { t } = useTranslation()
  const leftSidebarVisible = useUIStore(state => state.leftSidebarVisible)
  const toggleLeftSidebar = useUIStore(state => state.toggleLeftSidebar)
  const sourceDir = useOrganizerStore(state => state.sourceDir)
  const hasQueue = useOrganizerStore(state => state.clips.length > 0)
  const isLoading = useOrganizerStore(state => state.isLoading)
  const isMacOS = useIsMacOS()

  if (!sourceDir) return null

  return (
    <div className="flex items-center gap-1">
      {hasQueue && (
        <ToolButton
          label={t(
            leftSidebarVisible
              ? 'titlebar.hideLeftSidebar'
              : 'titlebar.showLeftSidebar'
          )}
          shortcut={isMacOS ? '⌘1' : 'Ctrl+1'}
          aria-pressed={leftSidebarVisible}
          onClick={toggleLeftSidebar}
          className="aria-pressed:bg-transparent"
        >
          <PanelLeft className="rtl:-scale-x-100" />
        </ToolButton>
      )}
      <Button
        variant="ghost"
        size="sm"
        disabled={isLoading}
        title={`${sourceDir}\n${t('organizer.changeFolder')}`}
        onMouseDown={event => event.preventDefault()}
        onClick={() => void pickFolder()}
        className="max-w-56"
      >
        <FolderOpen className="text-muted-foreground" />
        <span dir="ltr" className="truncate">
          {folderName(sourceDir)}
        </span>
      </Button>
    </div>
  )
}

/**
 * Right-side toolbar actions (undo, swipe actions, shortcuts, preferences).
 * Place this before window controls on Windows, or at the end on macOS/Linux.
 */
export function TitleBarRightActions() {
  const { t } = useTranslation()
  const rightSidebarVisible = useUIStore(state => state.rightSidebarVisible)
  const toggleRightSidebar = useUIStore(state => state.toggleRightSidebar)
  const setOrganizerSettingsOpen = useUIStore(
    state => state.setOrganizerSettingsOpen
  )
  const setOrganizerShortcutsHelpOpen = useUIStore(
    state => state.setOrganizerShortcutsHelpOpen
  )
  const hasSession = useOrganizerStore(state => state.sourceDir !== null)
  const canUndo = useOrganizerStore(state => state.undoStack.length > 0)
  const isMacOS = useIsMacOS()
  const commandContext = useCommandContext()
  const mod = isMacOS ? '⌘' : 'Ctrl+'

  const handleOpenPreferences = async () => {
    const result = await executeCommand('open-preferences', commandContext)
    if (!result.success && result.error) {
      commandContext.showToast(result.error, 'error')
    }
  }

  return (
    <div className="flex items-center gap-1">
      {hasSession && (
        <ToolButton
          label={t('organizer.undo.label')}
          shortcut="Z"
          disabled={!canUndo}
          onClick={() => void undoDecision()}
        >
          <Undo2 />
        </ToolButton>
      )}
      <ToolButton
        label={t('organizer.settings.title')}
        shortcut={`${mod}.`}
        onClick={() => setOrganizerSettingsOpen(true)}
      >
        <SlidersHorizontal />
      </ToolButton>
      <ToolButton
        label={t('organizer.shortcuts.title')}
        shortcut="?"
        onClick={() => setOrganizerShortcutsHelpOpen(true)}
      >
        <Keyboard />
      </ToolButton>
      <ToolButton
        label={t('preferences.title')}
        shortcut={`${mod},`}
        onClick={() => void handleOpenPreferences()}
      >
        <Settings />
      </ToolButton>
      {hasSession && (
        <ToolButton
          label={t(
            rightSidebarVisible
              ? 'titlebar.hideRightSidebar'
              : 'titlebar.showRightSidebar'
          )}
          shortcut={`${mod}2`}
          aria-pressed={rightSidebarVisible}
          onClick={toggleRightSidebar}
          className="aria-pressed:bg-transparent"
        >
          <PanelRight className="rtl:-scale-x-100" />
        </ToolButton>
      )}
    </div>
  )
}

interface TitleBarTitleProps {
  title?: string
}

/**
 * Centered title: the app name, or progress once a folder is open.
 * Uses absolute positioning to stay centered regardless of other content.
 */
export function TitleBarTitle({ title = 'Sortie' }: TitleBarTitleProps) {
  const { t } = useTranslation()
  const sourceDir = useOrganizerStore(state => state.sourceDir)
  const done = useOrganizerStore(state => state.processedCount)
  const remaining = useOrganizerStore(state => state.clips.length)

  return (
    <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
      <span className="text-sm font-medium whitespace-nowrap tabular-nums">
        {sourceDir
          ? t('organizer.progress.count', { done, total: done + remaining })
          : title}
      </span>
    </div>
  )
}
