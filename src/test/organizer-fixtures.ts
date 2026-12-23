import type { VideoClip } from '@/lib/tauri-bindings'

export const clip = (id: string, size = 100): VideoClip => ({
  id,
  path: `/card/${id}.mp4`,
  filename: `${id}.mp4`,
  size,
  duration_secs: 0,
  format: 'mp4',
})
