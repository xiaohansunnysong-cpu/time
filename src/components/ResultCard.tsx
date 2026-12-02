import { useEffect, useState } from 'react'
import { THEME_LIST, THEMES } from '../themes'
import type { Activity, ThemeId } from '../types'
import { NOTE_LIMIT } from '../lib/storage'

type Props = {
  activity: Activity
  reshuffled: boolean
  saved: boolean
  note: string
  copyHint: string
  activeTheme: ThemeId
  onAccept: () => void
  onUpdateNote: (note: string) => void
  onRedraw: () => void
  onCopy: () => void
  onSelectTheme: (theme: ThemeId) => void
  onOpenWishes: () => void
}

export function ResultCard({
  activity,
  reshuffled,
  saved,
  note,
  copyHint,
  activeTheme,
  onAccept,
  onUpdateNote,
  onRedraw,
  onCopy,
  onSelectTheme,
  onOpenWishes,
}: Props) {
  const theme = THEMES[activity.theme]
  const [draft, setDraft] = useState(note)

  useEffect(() => {
    setDraft(note)
  }, [note, activity.id])

  return (
    <article className="card" id="result" tabIndex={-1} data-testid="result-card">
      {saved && <span className="stamp">已收下</span>}
      <p className="eyebrow">
        <span>{theme.name}</span>
        <span className="dot-sep" />
        <span>{activity.tag}</span>
      </p>
      <h2>{activity.title}</h2>
      <p className="task">{activity.task}</p>
      {activity.task.includes('心愿墙') ? (
        <button type="button" className="btn" onClick={onOpenWishes}>
          去心愿墙
        </button>
      ) : null}
      <div className="twist">
        <span>彩蛋玩法</span>
        <p>{activity.twist}</p>
      </div>
      {reshuffled && <p className="reshuffle">这个主题的盒子都见过啦，已经重新洗牌。</p>}

      {saved ? (
        <label className="note-field">
          <span>留下一句今晚的故事，也可以空着</span>
          <textarea
            value={draft}
            maxLength={NOTE_LIMIT}
            rows={2}
            placeholder="一句就好，比如：他笑到蹲下去"
            data-testid="note-input"
            onChange={(event) => setDraft(event.target.value)}
            onBlur={() => onUpdateNote(draft)}
          />
          <span className="note-meta">
            {draft.trim().length}/{NOTE_LIMIT}
            <button type="button" className="text-btn" onClick={() => onUpdateNote(draft)}>
              {note.trim() ? '已写进纪念册' : '记下这一句'}
            </button>
          </span>
        </label>
      ) : (
        <button type="button" className="btn btn-primary" data-testid="accept" onClick={onAccept}>
          收下这个挑战
        </button>
      )}

      <div className="action-row">
        <button type="button" className="btn btn-ghost" data-testid="redraw" onClick={onRedraw}>
          再拆一盒
        </button>
        <button type="button" className="btn btn-ghost" data-testid="copy" onClick={onCopy}>
          复制分享
        </button>
      </div>
      {copyHint && (
        <p className="copy-hint" role="status">
          {copyHint}
        </p>
      )}

      <div className="switcher">
        <p>换个主题</p>
        <div className="mini-themes" role="radiogroup" aria-label="换个主题">
          {THEME_LIST.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={item.id === activeTheme}
              className={item.id === activeTheme ? 'is-active' : ''}
              onClick={() => onSelectTheme(item.id)}
            >
              {item.name}
            </button>
          ))}
        </div>
      </div>
    </article>
  )
}
