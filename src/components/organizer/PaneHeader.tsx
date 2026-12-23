interface PaneHeaderProps {
  title: string
  children?: React.ReactNode
}

export function PaneHeader({ title, children }: PaneHeaderProps) {
  return (
    <div className="flex h-11 shrink-0 items-center justify-between gap-2 px-3.5">
      <h2 className="truncate text-sm font-semibold">{title}</h2>
      {children}
    </div>
  )
}
