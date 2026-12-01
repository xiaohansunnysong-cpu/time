import { useEffect, useRef, useState } from 'react'
import { formatAcceptedAt } from '../lib/date'
import { NOTE_LIMIT, trimNote } from '../lib/storage'
import { THEME_LIST, THEMES } from '../themes'
import type { CollectionEntry, ThemeId } from '../types'

type Filter = ThemeId | 'all'

type Props = {
  open: boolean
  entries: CollectionEntry[]
  onClose: () => void
  onUpdateNote: (entryId: string, note: string) => void
  onRemove: (entryId: string) => void
}

export function CollectionDrawer({ open, entries, onClose, onUpdateNote, onRemove }: Props) {
  const [filter, setFilter] = useState<Filter>('all')
  const closeRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  const shown = filter === 'all' ? entries : entries.filter((entry) => entry.theme === filter)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current()
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    closeRef.current?.focus()
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
      previous?.focus()
    }
  }, [open])

  if (!open) return null

  const groups =
    filter === 'all'
      ? THEME_LIST.map((theme) => ({
          theme,
          items: shown.filter((entry) => entry.theme === theme.id),
        })).filter((group) => group.items.length > 0)
      : []

  return (
    <div className="drawer-root">
      <button type="button" className="backdrop" aria-label="关闭纪念册" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="album-title" data-testid="album">
        <header className="drawer-head">
          <div>
            <p className="eyebrow">本地收藏</p>
            <h2 id="album-title">盲盒纪念册</h2>
          </div>
          <button ref={closeRef} type="button" className="icon-btn" onClick={onClose} aria-label="关闭纪念册">
            ×
          </button>
        </header>
        <div className="filters" role="toolbar" aria-label="按主题筛选">
          <button type="button" className={filter === 'all' ? 'is-active' : ''} onClick={() => setFilter('all')}>
            全部 {entries.length}
          </button>
          {THEME_LIST.map((theme) => {
            const count = entries.filter((entry) => entry.theme === theme.id).length
            return (
              <button
                key={theme.id}
                type="button"
                className={filter === theme.id ? 'is-active' : ''}
                onClick={() => setFilter(theme.id)}
              >
                {theme.name} {count}
              </button>
            )
          })}
        </div>
        <div className="drawer-body">
          {shown.length === 0 ? (
            <div className="empty">
              <p>{filter === 'all' ? '纪念册还是空的。' : `${THEMES[filter].name}还没有收进来。`}</p>
              <p>拆开一只盒子，把今晚的一句小事留下来。</p>
            </div>
          ) : filter === 'all' ? (
            groups.map((group) => (
              <section key={group.theme.id} className="album-group">
                <h3>
                  {group.theme.name}
                  <small>{group.theme.epithet}</small>
                </h3>
                {group.items.map((entry) => (
                  <AlbumEntry key={entry.entryId} entry={entry} onUpdateNote={onUpdateNote} onRemove={onRemove} />
                ))}
              </section>
            ))
          ) : (
            shown.map((entry) => (
              <AlbumEntry key={entry.entryId} entry={entry} onUpdateNote={onUpdateNote} onRemove={onRemove} />
            ))
          )}
        </div>
      </aside>
    </div>
  )
}

function AlbumEntry({
  entry,
  onUpdateNote,
  onRemove,
}: {
  entry: CollectionEntry
  onUpdateNote: (entryId: string, note: string) => void
  onRemove: (entryId: string) => void
}) {
  const [draft, setDraft] = useState(entry.note)
  const [confirming, setConfirming] = useState(false)
  const theme = THEMES[entry.theme]

  useEffect(() => {
    setDraft(entry.note)
  }, [entry.note, entry.entryId])

  return (
    <article className="album-card">
      <header>
        <span className="album-tag">{entry.tag}</span>
        <time dateTime={new Date(entry.acceptedAt).toISOString()}>{formatAcceptedAt(entry.acceptedAt)}</time>
      </header>
      <h4>{entry.title}</h4>
      <p>{entry.task}</p>
      <label>
        <span className="sr-only">{theme.name}纪念一句</span>
        <textarea
          value={draft}
          rows={2}
          maxLength={NOTE_LIMIT}
          placeholder="补一句今晚的小事"
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => {
            if (trimNote(draft) !== entry.note) onUpdateNote(entry.entryId, draft)
          }}
        />
      </label>
      {confirming ? (
        <div className="confirm-row">
          <button type="button" className="text-btn" onClick={() => onRemove(entry.entryId)}>
            确认移出
          </button>
          <button type="button" className="text-btn" onClick={() => setConfirming(false)}>
            留下
          </button>
        </div>
      ) : (
        <button type="button" className="text-btn" onClick={() => setConfirming(true)}>
          移出纪念册
        </button>
      )}
    </article>
  )
}
