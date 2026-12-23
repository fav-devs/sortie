import { convertFileSrc } from '@tauri-apps/api/core'
import { useOrganizerStore } from '@/store/organizer-store'

/** Loads the next clip early, so it starts as soon as this one is sorted. */
export function ClipPreload() {
  const next = useOrganizerStore(state => state.clips[state.currentIndex + 1])
  if (!next) return null
  return (
    <video
      key={next.id}
      src={convertFileSrc(next.path)}
      preload="auto"
      muted
      hidden
      aria-hidden
    />
  )
}
