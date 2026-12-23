import { useTranslation } from 'react-i18next'
import { useFolderDrop } from '@/hooks/useFolderDrop'

export function FolderDropOverlay() {
  const { t } = useTranslation()
  const isOver = useFolderDrop()
  if (!isOver) return null

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-background/85 p-4">
      <div className="absolute inset-3 rounded-lg border-2 border-ring" />
      <p className="text-2xl font-semibold">{t('organizer.drop')}</p>
    </div>
  )
}
