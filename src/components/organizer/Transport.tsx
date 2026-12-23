import { useEffect, useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Pause, Play, Repeat, Volume2, VolumeX } from 'lucide-react'
import { PLAYBACK_RATES } from '@/hooks/useOrganizerKeyboard'
import { formatTime } from '@/lib/organizer/format'
import { cn } from '@/lib/utils'
import { useOrganizerStore } from '@/store/organizer-store'
import { ToolButton } from './ToolButton'

interface TransportProps {
  videoRef: RefObject<HTMLVideoElement | null>
  isPlaying: boolean
  duration: number
  disabled: boolean
  onToggle: () => void
  onSeek: (seconds: number) => void
}

const fillStyle = (fraction: number) =>
  ({ '--fill': `${fraction * 100}%` }) as React.CSSProperties

/** Hand the keyboard back to sorting after a slider was used with the mouse. */
const releaseFocus = (event: React.PointerEvent<HTMLInputElement>) =>
  event.currentTarget.blur()

export function Transport({
  videoRef,
  isPlaying,
  duration,
  disabled,
  onToggle,
  onSeek,
}: TransportProps) {
  const { t } = useTranslation()
  const [time, setTime] = useState(0)
  const playbackRate = useOrganizerStore(state => state.playbackRate)
  const setPlaybackRate = useOrganizerStore(state => state.setPlaybackRate)
  const volume = useOrganizerStore(state => state.volume)
  const setVolume = useOrganizerStore(state => state.setVolume)
  const muted = useOrganizerStore(state => state.muted)
  const toggleMuted = useOrganizerStore(state => state.toggleMuted)
  const loop = useOrganizerStore(state => state.loop)
  const toggleLoop = useOrganizerStore(state => state.toggleLoop)

  // timeupdate fires about four times a second, which makes the slider jump.
  // Follow the video every frame while it plays, and on every seek.
  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const sync = () => setTime(video.currentTime)
    let frame = 0
    const tick = () => {
      sync()
      frame = requestAnimationFrame(tick)
    }
    if (isPlaying) frame = requestAnimationFrame(tick)
    video.addEventListener('seeking', sync)
    video.addEventListener('timeupdate', sync)
    return () => {
      cancelAnimationFrame(frame)
      video.removeEventListener('seeking', sync)
      video.removeEventListener('timeupdate', sync)
    }
  }, [videoRef, isPlaying])

  const seek = (seconds: number) => {
    setTime(seconds)
    onSeek(seconds)
  }

  const audible = muted ? 0 : volume

  return (
    // Media controls run left to right in every language.
    <div dir="ltr" className="flex shrink-0 flex-col gap-1.5">
      <div className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
        <span className="min-w-8">{formatTime(time)}</span>
        <input
          type="range"
          min={0}
          max={duration || 1}
          step={0.01}
          value={Math.min(time, duration || 1)}
          disabled={disabled || duration === 0}
          onChange={event => seek(Number(event.target.value))}
          onPointerUp={releaseFocus}
          aria-label={t('organizer.player.seek')}
          aria-valuetext={formatTime(time)}
          className="sortie-range min-w-0 flex-1"
          style={fillStyle(duration ? time / duration : 0)}
        />
        <span className="min-w-8 text-end">{formatTime(duration)}</span>
      </div>

      <div className="flex items-center gap-1">
        <ToolButton
          label={t(
            isPlaying ? 'organizer.player.pause' : 'organizer.player.play'
          )}
          shortcut={t('organizer.keys.space')}
          onClick={onToggle}
          disabled={disabled}
          className="text-foreground"
        >
          {isPlaying ? (
            <Pause className="fill-current" />
          ) : (
            <Play className="fill-current" />
          )}
        </ToolButton>
        <ToolButton
          label={t(muted ? 'organizer.player.unmute' : 'organizer.player.mute')}
          shortcut="M"
          onClick={toggleMuted}
        >
          {audible === 0 ? <VolumeX /> : <Volume2 />}
        </ToolButton>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={audible}
          onChange={event => setVolume(Number(event.target.value))}
          onPointerUp={releaseFocus}
          aria-label={t('organizer.player.volume')}
          className="sortie-range w-20"
          style={fillStyle(audible)}
        />

        <ToolButton
          label={t('organizer.player.loop')}
          onClick={toggleLoop}
          aria-pressed={loop}
          className="ms-auto"
        >
          <Repeat />
        </ToolButton>
        <div
          role="group"
          aria-label={t('organizer.player.speed')}
          className="flex rounded-md bg-foreground/6 p-0.5"
        >
          {PLAYBACK_RATES.map((rate, index) => (
            <button
              key={rate}
              type="button"
              aria-pressed={rate === playbackRate}
              title={`${t('organizer.player.speed')} (${index + 1})`}
              onMouseDown={event => event.preventDefault()}
              onClick={() => setPlaybackRate(rate)}
              className={cn(
                'h-7 min-w-9 rounded-[5px] px-1.5 text-xs font-medium text-muted-foreground tabular-nums hover:text-foreground',
                rate === playbackRate &&
                  'bg-card text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.2)]'
              )}
            >
              {rate}×
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
