import { gsap } from 'gsap'
import { RotateCcwIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { MenuItem } from './api'
import { type VideoLabel, videoLabels } from './video-labels'

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const motion = {
  left: { line: { scaleX: 0 }, text: { x: 12 } },
  right: { line: { scaleX: 0 }, text: { x: -12 } },
  bottom: { line: { scaleY: 0 }, text: { y: -8 } },
}

const styles = {
  left: { label: '-translate-y-1/2 flex-row-reverse', line: 'h-px origin-right', text: '' },
  right: { label: '-translate-y-1/2', line: 'h-px origin-left', text: '' },
  bottom: { label: '-translate-x-1/2 flex-col', line: 'w-px origin-top', text: 'rounded-full bg-black/60' },
}

const position = ({ x, y, side }: VideoLabel) =>
  ({
    left: { top: `${y}%`, left: '3%', right: `${100 - x}%` },
    right: { top: `${y}%`, left: `${x}%`, right: '3%' },
    bottom: { top: `${y}%`, left: `${x}%`, bottom: '1%' },
  })[side]

export const DishVideo = ({ item, onError }: { item: MenuItem; onError: () => void }) => {
  const video = useRef<HTMLVideoElement>(null)
  const overlay = useRef<HTMLDivElement>(null)
  const [ended, setEnded] = useState(false)

  const play = () => {
    setEnded(false)
    // Rejected when the browser blocks autoplay, for example to save battery.
    video.current?.play().catch(showEnd)
  }
  const showEnd = () => {
    const element = video.current
    if (!element) return
    if (Number.isFinite(element.duration)) element.currentTime = element.duration
    setEnded(true)
  }

  useEffect(() => {
    if (!ended) return
    const context = gsap.context(() => {
      const timeline = gsap.timeline()
      timeline.to(overlay.current, { opacity: 1, duration: 0.4 })
      for (const label of gsap.utils.toArray<HTMLElement>('[data-label]')) {
        const { line, text } = motion[label.dataset.label as VideoLabel['side']]
        timeline
          .from(label.querySelector('[data-dot]'), { scale: 0, duration: 0.25, ease: 'back.out(3)' }, '<0.15')
          .from(label.querySelector('[data-line]'), { ...line, duration: 0.35, ease: 'power2.out' }, '<0.05')
          .from(label.querySelector('[data-text]'), { ...text, opacity: 0, duration: 0.35, ease: 'power2.out' }, '<0.15')
      }
      if (reducedMotion()) timeline.progress(1)
    }, overlay)
    return () => context.revert()
  }, [ended])

  return (
    <div className="relative aspect-video overflow-hidden bg-muted">
      <video
        ref={video}
        src={`/api/v1/videos/${encodeURIComponent(item.video)}`}
        poster={item.image && `/api/v1/images/${encodeURIComponent(item.image)}`}
        className="size-full object-cover"
        aria-label={`${item.name}, separated into its ingredients`}
        muted
        playsInline
        preload="auto"
        onLoadedMetadata={() => (reducedMotion() ? showEnd() : play())}
        onEnded={() => setEnded(true)}
        onError={onError}
      />
      <div
        ref={overlay}
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_45%_90%_at_center,transparent_50%,rgb(0_0_0/0.65))] opacity-0"
      >
        <ul aria-label="Ingredients">
          {videoLabels[item.video]?.map((label) => (
            <li
              key={label.text}
              data-label={label.side}
              className={cn('absolute flex items-center', styles[label.side].label)}
              style={position(label)}
            >
              <span data-dot className="size-1.5 shrink-0 rounded-full bg-white shadow sm:size-2" />
              <span data-line className={cn('flex-1 bg-white', styles[label.side].line)} />
              <span
                data-text
                className={cn(
                  'px-1.5 text-xs font-medium whitespace-nowrap text-white max-[350px]:px-1 max-[350px]:text-[10px] sm:px-2 sm:text-base',
                  styles[label.side].text,
                )}
              >
                {label.text}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {ended && !reducedMotion() && (
        <Button variant="secondary" size="icon-sm" className="absolute right-2 bottom-2" onClick={play}>
          <RotateCcwIcon />
          <span className="sr-only">Replay video</span>
        </Button>
      )}
    </div>
  )
}
