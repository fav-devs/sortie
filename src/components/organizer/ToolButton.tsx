import type { ComponentProps } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface ToolButtonProps extends ComponentProps<typeof Button> {
  label: string
  /** Key that does the same thing, shown in the tooltip. */
  shortcut?: string
}

/**
 * Icon button for toolbars. A mouse click does not take focus, so Space keeps
 * playing the clip afterwards. Tab still reaches it.
 */
export function ToolButton({
  label,
  shortcut,
  className,
  ...props
}: ToolButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      title={shortcut ? `${label} (${shortcut})` : label}
      onMouseDown={event => event.preventDefault()}
      className={cn(
        'text-muted-foreground hover:text-foreground aria-pressed:bg-accent aria-pressed:text-foreground',
        className
      )}
      {...props}
    />
  )
}
