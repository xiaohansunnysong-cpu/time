import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import type { ThemeMeta } from '../themes'

type Props = {
  theme: ThemeMeta
  phase: 'sealed' | 'opening'
  reduced: boolean
  onOpen: () => void
}

type Bit = {
  id: number
  x: number
  y: number
  size: number
  delay: number
  duration: number
}

export function BlindBox({ theme, phase, reduced, onOpen }: Props) {
  const [hold, setHold] = useState(0)
  const [tilt, setTilt] = useState({ x: -14, y: 18 })
  const progressRef = useRef(0)
  const downRef = useRef(false)
  const openedRef = useRef(false)
  const frameRef = useRef(0)

  const bits = useMemo<Bit[]>(
    () =>
      Array.from({ length: 16 }, (_, id) => ({
        id,
        x: (Math.random() - 0.5) * 240,
        y: -30 - Math.random() * 170,
        size: 3 + Math.random() * 5,
        delay: Math.random() * 0.08,
        duration: 0.55 + Math.random() * 0.45,
      })),
    [],
  )

  useEffect(() => {
    if (phase === 'sealed') {
      openedRef.current = false
      progressRef.current = 0
      setHold(0)
    }
  }, [phase])

  useEffect(() => () => cancelAnimationFrame(frameRef.current), [])

  function finishOpen() {
    if (openedRef.current || phase !== 'sealed') return
    openedRef.current = true
    downRef.current = false
    cancelAnimationFrame(frameRef.current)
    onOpen()
  }

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (phase !== 'sealed') return
    event.currentTarget.setPointerCapture(event.pointerId)
    downRef.current = true
    const start = performance.now()
    const tick = (now: number) => {
      if (!downRef.current) return
      const next = Math.min(1, (now - start) / 680)
      progressRef.current = next
      setHold(next)
      if (next >= 1) {
        finishOpen()
        return
      }
      frameRef.current = requestAnimationFrame(tick)
    }
    frameRef.current = requestAnimationFrame(tick)
  }

  function onPointerUp() {
    if (!downRef.current || phase !== 'sealed') return
    downRef.current = false
    cancelAnimationFrame(frameRef.current)
    if (!openedRef.current) finishOpen()
    setHold(0)
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (reduced || phase === 'opening' || event.pointerType === 'touch') return
    const rect = event.currentTarget.getBoundingClientRect()
    const px = (event.clientX - rect.left) / rect.width - 0.5
    const py = (event.clientY - rect.top) / rect.height - 0.5
    setTilt({ x: -14 + py * -18, y: 18 + px * 26 })
  }

  const style = {
    '--rx': `${tilt.x}deg`,
    '--ry': `${tilt.y}deg`,
    '--hold': String(hold),
  } as CSSProperties

  return (
    <div
      className="box-stage"
      onPointerMove={onPointerMove}
      onPointerLeave={() => setTilt({ x: -14, y: 18 })}
    >
      <button
        id="blind-box"
        type="button"
        className={`unbox ${phase === 'opening' ? 'is-opening' : ''} ${hold > 0.02 ? 'is-holding' : ''}`}
        style={style}
        aria-label={`拆开${theme.name}盲盒`}
        data-testid="blind-box"
        disabled={phase !== 'sealed'}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            finishOpen()
          }
        }}
      >
        <span className="floor-shadow" />
        <span className="gift">
          <span className="box-body">
            <span className="ribbon ribbon-v" />
            <span className="ribbon ribbon-h" />
            <span className="box-face">{theme.name}</span>
          </span>
          <span className="lid">
            <span className="ribbon ribbon-v lid-ribbon" />
            <span className="seal">
              <span className="seal-ring" />
              <span className="seal-char">{theme.seal}</span>
            </span>
          </span>
        </span>
        {phase === 'opening' && !reduced && (
          <span className="particles">
            {bits.map((bit) => (
              <span
                key={bit.id}
                style={
                  {
                    '--x': `${bit.x}px`,
                    '--y': `${bit.y}px`,
                    '--d': `${bit.duration}s`,
                    '--delay': `${bit.delay}s`,
                    width: bit.size,
                    height: bit.size,
                  } as CSSProperties
                }
              />
            ))}
          </span>
        )}
      </button>
      <p className="hint">{phase === 'opening' ? '封条松开了' : '按住撕开封条，或轻点一下'}</p>
    </div>
  )
}
