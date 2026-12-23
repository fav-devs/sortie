import { ClipDetails } from '@/components/organizer/ClipDetails'
import { SortHistory } from '@/components/organizer/SortHistory'
import { cn } from '@/lib/utils'

interface RightSideBarProps {
  children?: React.ReactNode
  className?: string
}

export function RightSideBar({ children, className }: RightSideBarProps) {
  return (
    <aside
      className={cn(
        'flex h-full flex-col overflow-hidden bg-background',
        className
      )}
    >
      {children || (
        <>
          <ClipDetails />
          <SortHistory />
        </>
      )}
    </aside>
  )
}
