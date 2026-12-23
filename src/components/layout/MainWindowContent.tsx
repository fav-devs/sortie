import { cn } from '@/lib/utils'
import { OrganizerView } from '@/components/organizer/OrganizerView'

interface MainWindowContentProps {
  children?: React.ReactNode
  className?: string
}

export function MainWindowContent({
  children,
  className,
}: MainWindowContentProps) {
  return (
    <main className={cn('h-full overflow-hidden', className)}>
      {children || <OrganizerView />}
    </main>
  )
}
