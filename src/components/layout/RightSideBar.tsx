import { ClipDetails } from '@/components/organizer/ClipDetails'
import { ClipInsights } from '@/components/organizer/ClipInsights'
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
          <ClipInsights />
          <SortHistory />
        </>
      )}
    </aside>
  )
}
