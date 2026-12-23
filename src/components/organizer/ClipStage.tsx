import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from 'react'
import { useTranslation } from 'react-i18next'
import { convertFileSrc } from '@tauri-apps/api/core'
import type { OrganizerGestures } from '@/hooks/useOrganizerGestures'
import { formatSize, formatTime } from '@/lib/organizer/format'
import type { SwipeConfig, VideoClip } from '@/lib/tauri-bindings'
import { useOrganizerStore } from '@/store/organizer-store'
import { useUIStore } from '@/store/ui-store'
import { SwipeCard } from './SwipeCard'
import { Transport } from './Transport'

export interface ClipPlayer {
  toggle: () => void
  seekBy: (seconds: number) => void
  /** Pause and move by about one frame. */
  stepFrame: (step: 1 | -1) => void
}

interface ClipStageProps {
  clip: VideoClip
  swipe: SwipeConfig
  gestures: OrganizerGestures
  ref: Ref<ClipPlayer>
}

/** Most footage is 24 to 30 frames a second. The exact rate is not exposed. */
const FRAME_SECONDS = 1 / 30

/** One clip: its name, the picture, and playback. Remounts for every clip. */
export function ClipStage({ clip, swipe, gestures, ref }: ClipStageProps) {
  const { t, i18n } = useTranslation()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  const playbackRate = useOrganizerStore(state => state.playbackRate)
  const volume = useOrganizerStore(state => state.volume)
  const muted = useOrganizerStore(state => state.muted)
  const loop = useOrganizerStore(state => state.loop)
  const leaving = useOrganizerStore(state => state.leaving)
  // The clip panel already lists these facts while it is open.
  const showFacts = !useUIStore(state => state.rightSidebarVisible)
  const setMedia = useOrganizerStore(state => state.setMedia)
  const media = useOrganizerStore(state =>
    state.media?.clipId === clip.id ? state.media : null
  )

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    // Loading a source resets playbackRate to the default rate.
    video.defaultPlaybackRate = playbackRate
    video.playbackRate = playbackRate
  }, [playbackRate])

  useEffect(() => {
    if (videoRef.current) videoRef.current.volume = volume
  }, [volume])

  const toggle = () => {
    const video = videoRef.current
    if (!video || failed) return
    if (video.paused) {
      // A refused or interrupted play() leaves the clip paused, which the
      // play button already shows.
      video.play().catch(() => setIsPlaying(!video.paused))
    } else {
      video.pause()
    }
  }

  const seekTo = (seconds: number) => {
    if (videoRef.current) videoRef.current.currentTime = seconds
  }

  const seekBy = (seconds: number) => {
    const video = videoRef.current
    if (!video || !Number.isFinite(video.duration)) return
    video.currentTime = Math.min(
      Math.max(video.currentTime + seconds, 0),
      video.duration
    )
  }

  const stepFrame = (step: 1 | -1) => {
    videoRef.current?.pause()
    seekBy(step * FRAME_SECONDS)
  }

  useImperativeHandle(ref, () => ({ toggle, seekBy, stepFrame }))

  const ratio = media?.height ? media.width / media.height : 16 / 9
  const facts = [
    media && formatTime(media.duration),
    media?.height ? `${media.width} × ${media.height}` : null,
    formatSize(clip.size, i18n.language),
  ].filter(Boolean)

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 dir="ltr" className="truncate text-sm font-semibold">
          {clip.filename}
        </h2>
        {showFacts && (
          <p
            dir="ltr"
            className="flex shrink-0 gap-3 text-xs text-muted-foreground tabular-nums"
          >
            {facts.map(fact => (
              <bdi key={fact}>{fact}</bdi>
            ))}
          </p>
        )}
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center [container-type:size]">
        <div
          className="animate-in fade-in zoom-in-[0.98] duration-150"
          style={{
            aspectRatio: ratio,
            width: `min(100cqw, calc(100cqh * ${ratio}))`,
          }}
        >
          <SwipeCard swipe={swipe} gestures={gestures} leaving={leaving}>
            <video
              ref={videoRef}
              src={convertFileSrc(clip.path)}
              autoPlay
              playsInline
              preload="auto"
              loop={loop}
              muted={muted}
              className="size-full object-contain"
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onError={() => setFailed(true)}
              onLoadedMetadata={event => {
                const video = event.currentTarget
                setMedia({
                  clipId: clip.id,
                  duration: video.duration,
                  width: video.videoWidth,
                  height: video.videoHeight,
                })
              }}
            />
            {failed && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black p-6 text-center text-white">
                <p className="text-sm font-medium">
                  {t('organizer.player.failed')}
                </p>
                <p className="max-w-xs text-xs text-white/70">
                  {t('organizer.player.failedHint')}
                </p>
              </div>
            )}
          </SwipeCard>
        </div>
      </div>

      <Transport
        videoRef={videoRef}
        isPlaying={isPlaying}
        duration={media?.duration ?? 0}
        disabled={failed}
        onToggle={toggle}
        onSeek={seekTo}
      />
    </div>
  )
}
