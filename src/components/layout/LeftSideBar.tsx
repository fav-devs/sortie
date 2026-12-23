import { ClipQueue } from '@/components/organizer/ClipQueue'
import { cn } from '@/lib/utils'

interface LeftSideBarProps {
  children?: React.ReactNode
  className?: string
}

export function LeftSideBar({ children, className }: LeftSideBarProps) {
  return (
    <aside
      className={cn(
        'flex h-full flex-col overflow-hidden bg-background',
        className
      )}
    >
      {children || <ClipQueue />}
    </aside>
  )
}
