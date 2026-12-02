import { useEffect, useMemo, useRef, useState } from 'react'
import { Ambient } from './components/Ambient'
import { BlindBox } from './components/BlindBox'
import { CollectionDrawer } from './components/CollectionDrawer'
import { WishDrawer } from './components/WishDrawer'
import { ResultCard } from './components/ResultCard'
import { ThemeMark } from './components/ThemeMark'
import { ThemeSwitcher } from './components/ThemeSwitcher'
import { activitiesByTheme } from './data'
import { usePrefersReducedMotion } from './hooks/usePrefersReducedMotion'
import { createSfx } from './lib/audio'
import { localDateString } from './lib/date'
import { drawActivity, remainingCount } from './lib/draw'
import { copyText, formatShare } from './lib/share'
import {
  bumpDaily,
  loadState,
  saveState,
  trimNote,
  visibleDailyCount,
  type PersistedState,
} from './lib/storage'
import { THEMES } from './themes'
import type { Activity, CollectionEntry, ThemeId } from './types'

const OPEN_MS = 920

export default function App() {
  const reduced = usePrefersReducedMotion()
  const audio = useMemo(() => createSfx(), [])
  const today = localDateString()
  const [state, setState] = useState<PersistedState>(() => {
    const loaded = loadState(localStorage, localDateString())
    document.documentElement.dataset.theme = loaded.theme
    return loaded
  })
  const [phase, setPhase] = useState<'sealed' | 'opening' | 'revealed'>('sealed')
  const [current, setCurrent] = useState<Activity | null>(null)
  const [reshuffled, setReshuffled] = useState(false)
  const [savedId, setSavedId] = useState<string | null>(null)
  const [albumOpen, setAlbumOpen] = useState(false)
  const [wishOpen, setWishOpen] = useState(false)
  const [copyHint, setCopyHint] = useState('')
  const busy = useRef(false)
  const timer = useRef<number | null>(null)
  const copyTimer = useRef<number | null>(null)

  const theme = THEMES[state.theme]
  const pool = activitiesByTheme[state.theme]
  const remaining = remainingCount(pool, state.drawn[state.theme])
  const daily = visibleDailyCount(state.daily, today)
  const savedEntry = state.collection.find((entry) => entry.entryId === savedId) ?? null

  useEffect(() => {
    saveState(localStorage, state)
  }, [state])

  useEffect(() => {
    document.documentElement.dataset.theme = state.theme
    document.title = `时间盲盒 · ${THEMES[state.theme].name}`
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEMES[state.theme].themeColor)
  }, [state.theme])

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current)
    },
    [],
  )

  useEffect(() => {
    if (phase !== 'revealed') return
    document.getElementById('result')?.focus()
  }, [phase, current?.id])

  function selectTheme(next: ThemeId) {
    if (busy.current) return
    if (next === state.theme && phase === 'sealed') {
      document.getElementById('blind-box')?.focus()
      return
    }
    setState((prev) => ({ ...prev, theme: next }))
    setPhase('sealed')
    setCurrent(null)
    setSavedId(null)
    setReshuffled(false)
    setCopyHint('')
  }

  function unbox() {
    if (busy.current) return
    const themeId = state.theme
    const result = drawActivity(activitiesByTheme[themeId], state.drawn[themeId])
    busy.current = true
    setPhase('opening')
    setCurrent(null)
    setSavedId(null)
    setCopyHint('')
    setReshuffled(result.reshuffled)
    if (state.sound) audio.playOpen()

    timer.current = window.setTimeout(() => {
      setCurrent(result.activity)
      setState((prev) => ({
        ...prev,
        drawn: { ...prev.drawn, [themeId]: result.drawnIds },
        daily: bumpDaily(prev.daily, localDateString()),
      }))
      setPhase('revealed')
      busy.current = false
    }, reduced ? 40 : OPEN_MS)
  }

  function acceptCurrent() {
    if (!current || savedId) return
    const entryId = crypto.randomUUID()
    const entry: CollectionEntry = {
      entryId,
      activityId: current.id,
      theme: current.theme,
      tag: current.tag,
      title: current.title,
      task: current.task,
      twist: current.twist,
      note: '',
      acceptedAt: Date.now(),
    }
    setSavedId(entryId)
    setState((prev) => ({ ...prev, collection: [entry, ...prev.collection] }))
  }

  function updateCurrentNote(note: string) {
    if (!savedId) return
    const trimmed = trimNote(note)
    setState((prev) => ({
      ...prev,
      collection: prev.collection.map((entry) => (entry.entryId === savedId ? { ...entry, note: trimmed } : entry)),
    }))
  }

  function updateEntryNote(entryId: string, note: string) {
    const trimmed = trimNote(note)
    setState((prev) => ({
      ...prev,
      collection: prev.collection.map((entry) => (entry.entryId === entryId ? { ...entry, note: trimmed } : entry)),
    }))
  }

  function removeEntry(entryId: string) {
    setState((prev) => ({ ...prev, collection: prev.collection.filter((entry) => entry.entryId !== entryId) }))
    if (savedId === entryId) setSavedId(null)
  }

  async function copyCurrent() {
    if (!current) return
    const ok = await copyText(formatShare(THEMES[current.theme].name, current))
    setCopyHint(ok ? '已复制，可以贴给对方' : '没有复制成功，请再试一次')
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current)
    copyTimer.current = window.setTimeout(() => setCopyHint(''), 2400)
  }

  function toggleSound() {
    const next = !state.sound
    if (next) audio.playToggle()
    setState((prev) => ({ ...prev, sound: next }))
  }

  const poolLabel =
    remaining === 0
      ? `${theme.name}这一轮都拆过了，下一盒会重新洗牌`
      : `${theme.name}还剩 ${remaining} 个没拆过`

  return (
    <>
      <Ambient />
      <div className="app">
        <header className="top">
          <div className="brand">
            <span className="brand-mark">
              <ThemeMark theme={theme.id} />
            </span>
            <div>
              <h1>时间盲盒</h1>
              <p>让生活跳出原有的轨迹</p>
            </div>
          </div>
          <div className="top-actions">
            <button
              type="button"
              className={`icon-btn ${state.sound ? 'is-on' : ''}`}
              aria-pressed={state.sound}
              aria-label={state.sound ? '关闭声音' : '打开声音'}
              data-testid="sound-toggle"
              onClick={toggleSound}
            >
              {state.sound ? <SoundOnIcon /> : <SoundOffIcon />}
            </button>
            <button type="button" className="album-btn" data-testid="open-wishes" onClick={() => setWishOpen(true)}>
              心愿墙
            </button>
            <button
              type="button"
              className="album-btn"
              data-testid="open-album"
              onClick={() => setAlbumOpen(true)}
            >
              纪念册
              <span>{state.collection.length}</span>
            </button>
          </div>
        </header>

        <p className="lede">不用先设时间，也不用填写心情。选好身边是谁，直接拆开。</p>
        <ThemeSwitcher active={state.theme} onSelect={selectTheme} />

        <main className="stage">
          <p className="theme-line">
            {theme.name}
            <span>{theme.epithet}</span>
          </p>
          <p className="blurb">{theme.blurb}</p>
          {phase === 'revealed' && current ? (
            <ResultCard
              activity={current}
              reshuffled={reshuffled}
              saved={Boolean(savedEntry)}
              note={savedEntry?.note ?? ''}
              copyHint={copyHint}
              activeTheme={state.theme}
              onAccept={acceptCurrent}
              onUpdateNote={updateCurrentNote}
              onRedraw={unbox}
              onCopy={() => void copyCurrent()}
              onSelectTheme={selectTheme}
              onOpenWishes={() => setWishOpen(true)}
            />
          ) : (
            <BlindBox theme={theme} phase={phase === 'opening' ? 'opening' : 'sealed'} reduced={reduced} onOpen={unbox} />
          )}
          <p className="status" aria-live="polite">
            <span className="count">今日已拆 {daily} 盒</span>
            <span>{poolLabel}</span>
          </p>
        </main>
      </div>
      <WishDrawer open={wishOpen} onClose={() => setWishOpen(false)} />
      <CollectionDrawer
        open={albumOpen}
        entries={state.collection}
        onClose={() => setAlbumOpen(false)}
        onUpdateNote={updateEntryNote}
        onRemove={removeEntry}
      />
    </>
  )
}

function SoundOnIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M4 9h3.2L12 5.2v13.6L7.2 15H4V9Zm11.2.4a4.5 4.5 0 0 1 0 5.2l-1.2-1a2.8 2.8 0 0 0 0-3.2l1.2-1Zm2.6-2.2a8 8 0 0 1 0 9.6l-1.2-1a6.3 6.3 0 0 0 0-7.6l1.2-1Z"
      />
    </svg>
  )
}

function SoundOffIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M4 9h3.2L12 5.2v13.6L7.2 15H4V9Zm12.1 1.1 1.4 1.4 1.4-1.4 1.1 1.1-1.4 1.4 1.4 1.4-1.1 1.1-1.4-1.4-1.4 1.4-1.1-1.1 1.4-1.4-1.4-1.4 1.1-1.1Z"
      />
    </svg>
  )
}
