import { useCallback, useEffect, useRef, useState } from 'react'
import { getClientId, loadNickname, saveNickname } from '../lib/identity'
import {
  createWish,
  fetchWishes,
  fulfillWish,
  formatRelative,
  helpWish,
  reportWish,
  toggleWishPlus,
  WISH_CATEGORIES,
  type Wish,
  type WishCategory,
} from '../lib/wishes'

const STATUS_LABEL = {
  open: '待人来',
  claimed: '有人接愿',
  fulfilled: '已还愿',
} as const

function uniqueWishes(wishes: Wish[]) {
  const seen = new Set<string>()
  return wishes.filter((wish) => {
    if (seen.has(wish.id)) return false
    seen.add(wish.id)
    return true
  })
}

type Props = {
  open: boolean
  onClose: () => void
}

export function WishDrawer({ open, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  const clientId = useRef('')
  const generation = useRef(0)
  const cursorRef = useRef<string | null>(null)
  const doneRef = useRef(false)
  const loadingRef = useRef(false)
  const errorRef = useRef('')
  const [wishes, setWishes] = useState<Wish[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<'open' | 'fulfilled'>('open')
  const [nickname, setNickname] = useState(loadNickname)
  const [text, setText] = useState('')
  const [category, setCategory] = useState<WishCategory>('其他')
  const [hint, setHint] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const [armed, setArmed] = useState<string | null>(null)
  onCloseRef.current = onClose

  const load = useCallback(async (reset: boolean, status: 'open' | 'fulfilled') => {
    if (loadingRef.current) return
    if (!reset && (doneRef.current || errorRef.current)) return
    loadingRef.current = true
    setLoading(true)
    if (reset) {
      errorRef.current = ''
      setError('')
      doneRef.current = false
      cursorRef.current = null
    }
    try {
      const page = await fetchWishes(reset ? null : cursorRef.current, clientId.current, status, AbortSignal.timeout(60_000))
      cursorRef.current = page.nextCursor
      doneRef.current = !page.nextCursor
      setWishes((current) => uniqueWishes(reset ? page.wishes : [...current, ...page.wishes]))
    } catch (caught) {
      const message = caught instanceof Error && caught.name === 'TimeoutError' ? '香火点得有点慢' : '香火还没点着'
      errorRef.current = message
      setError(message)
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    clientId.current = getClientId()
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current()
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    closeRef.current?.focus()
    const clock = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
      window.clearInterval(clock)
      previous?.focus()
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    const gen = generation.current + 1
    generation.current = gen
    loadingRef.current = true
    doneRef.current = false
    if (!clientId.current) clientId.current = getClientId()
    void (async () => {
      try {
        const page = await fetchWishes(null, clientId.current, filter, controller.signal)
        if (gen !== generation.current) return
        cursorRef.current = page.nextCursor
        doneRef.current = !page.nextCursor
        errorRef.current = ''
        setWishes(uniqueWishes(page.wishes))
        setError('')
      } catch (caught) {
        if (gen !== generation.current || (caught instanceof Error && caught.name === 'AbortError')) return
        const message = caught instanceof Error && caught.name === 'TimeoutError' ? '香火点得有点慢' : '香火还没点着'
        errorRef.current = message
        setError(message)
      } finally {
        if (gen === generation.current) {
          loadingRef.current = false
          setLoading(false)
        }
      }
    })()
    return () => controller.abort()
  }, [open, filter])

  if (!open) return null

  function patch(id: string, recipe: (wish: Wish) => Wish) {
    setWishes((current) => current.map((wish) => (wish.id === id ? recipe(wish) : wish)))
  }

  const firstLoad = loading && wishes.length === 0

  return (
    <div className="drawer-root">
      <button type="button" className="backdrop" aria-label="关闭心愿墙" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="wish-title" data-testid="wish-wall">
        <header className="drawer-head">
          <div>
            <p className="eyebrow">红绳系在树上</p>
            <h2 id="wish-title">心愿墙</h2>
          </div>
          <button ref={closeRef} type="button" className="icon-btn" onClick={onClose} aria-label="关闭心愿墙">
            ×
          </button>
        </header>
        <div className="drawer-body wish-body">
          <p className="wish-hint">见面请挑公共地方。别留下电话、邮箱、地址或其他联系方式。</p>
          <form
            className="wish-form"
            onSubmit={(event) => {
              event.preventDefault()
              const name = nickname.trim()
              const wish = text.trim()
              if (!name || !wish) {
                setHint('写一个绰号，再写一条心愿')
                return
              }
              void createWish({ nickname: name, text: wish, category, clientId: clientId.current }).then((result) => {
                if (!result.ok) {
                  setHint(result.error)
                  return
                }
                saveNickname(name)
                setText('')
                setHint('心愿已经系上了')
                if (filter === 'open') setWishes((current) => uniqueWishes([result.body, ...current]))
              })
            }}
          >
            <input
              value={nickname}
              maxLength={16}
              placeholder="绰号，这台设备会记住"
              aria-label="绰号"
              onChange={(event) => setNickname(event.target.value)}
            />
            <textarea
              value={text}
              maxLength={120}
              rows={3}
              placeholder="一个小愿望，比如：想有人陪我走十分钟"
              aria-label="心愿"
              onChange={(event) => setText(event.target.value)}
            />
            <div className="filters" role="toolbar" aria-label="心愿分类">
              {WISH_CATEGORIES.map((item) => (
                <button key={item} type="button" className={category === item ? 'is-active' : ''} onClick={() => setCategory(item)}>
                  {item}
                </button>
              ))}
            </div>
            <button type="submit" className="btn btn-primary">
              系上这条心愿
            </button>
            {hint ? <p className="wish-hint">{hint}</p> : null}
          </form>

          <div className="filters" role="toolbar" aria-label="心愿状态">
            <button
              type="button"
              className={filter === 'open' ? 'is-active' : ''}
              onClick={() => {
                if (filter === 'open') return
                setLoading(true)
                setWishes([])
                errorRef.current = ''
                setFilter('open')
              }}
            >
              树上的愿
            </button>
            <button
              type="button"
              className={filter === 'fulfilled' ? 'is-active' : ''}
              onClick={() => {
                if (filter === 'fulfilled') return
                setLoading(true)
                setWishes([])
                errorRef.current = ''
                setFilter('fulfilled')
              }}
            >
              已还愿
            </button>
          </div>

          {firstLoad ? (
            <p className="wish-hint" role="status">
              香火正在点燃…
            </p>
          ) : null}
          {error && wishes.length === 0 ? (
            <div className="wish-empty">
              <p>{error}</p>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  errorRef.current = ''
                  setLoading(true)
                  void load(true, filter)
                }}
              >
                再试一次
              </button>
            </div>
          ) : null}

          <div className="wish-grove">
            {wishes.map((wish) => (
              <WishRibbon
                key={wish.id}
                wish={wish}
                now={now}
                nickname={nickname.trim()}
                armed={armed === wish.id}
                onArm={() => setArmed(wish.id)}
                onPlus={() => {
                  const was = wish.plusedByMe
                  patch(wish.id, (item) => ({
                    ...item,
                    plusedByMe: !was,
                    plusCount: Math.max(0, item.plusCount + (was ? -1 : 1)),
                  }))
                  void toggleWishPlus(wish.id, clientId.current).then((result) => {
                    if (!result.ok) {
                      patch(wish.id, (item) => ({ ...item, plusedByMe: was, plusCount: wish.plusCount }))
                      setHint(result.error)
                      return
                    }
                    patch(wish.id, (item) => ({
                      ...item,
                      plusedByMe: result.body.plusedByMe,
                      plusCount: result.body.plusCount,
                    }))
                  })
                }}
                onHelp={(note) => {
                  const name = nickname.trim()
                  if (!name) {
                    setHint('先写下绰号')
                    return
                  }
                  void helpWish(wish.id, { nickname: name, note, clientId: clientId.current }).then((result) => {
                    if (!result.ok) {
                      setHint(result.error)
                      return
                    }
                    saveNickname(name)
                    patch(wish.id, (item) => ({
                      ...item,
                      status: result.body.status,
                      helps: [...item.helps, result.body.help],
                    }))
                  })
                }}
                onFulfill={(thankYou) => {
                  void fulfillWish(wish.id, { clientId: clientId.current, thankYou }).then((result) => {
                    if (!result.ok) {
                      setHint(result.error)
                      return
                    }
                    if (filter === 'open') setWishes((current) => current.filter((item) => item.id !== wish.id))
                    else patch(wish.id, () => result.body)
                    setHint('这条愿还上了')
                  })
                }}
                onReport={() => {
                  setArmed(null)
                  void reportWish(wish.id, clientId.current).then((result) => {
                    if (!result.ok) {
                      setHint(result.error)
                      return
                    }
                    if (result.body.hidden) setWishes((current) => current.filter((item) => item.id !== wish.id))
                    setHint(result.body.hidden ? '这条心愿被收起来了' : '已记下这张举报')
                  })
                }}
              />
            ))}
          </div>
          {!firstLoad && !error && wishes.length === 0 ? (
            <p className="wish-empty">{filter === 'open' ? '树上还空着。你可以先系上一条很小的愿。' : '还没有还愿的红绳。'}</p>
          ) : null}
          {wishes.length > 0 && !doneRef.current ? (
            <button type="button" className="btn" onClick={() => void load(false, filter)}>
              {loading ? '还在找红绳…' : '再看一些'}
            </button>
          ) : null}
        </div>
      </aside>
    </div>
  )
}

function WishRibbon({
  wish,
  now,
  nickname,
  armed,
  onArm,
  onPlus,
  onHelp,
  onFulfill,
  onReport,
}: {
  wish: Wish
  now: number
  nickname: string
  armed: boolean
  onArm: () => void
  onPlus: () => void
  onHelp: (note: string) => void
  onFulfill: (thankYou: string) => void
  onReport: () => void
}) {
  const [note, setNote] = useState('')
  const [thankYou, setThankYou] = useState('')
  const done = wish.status === 'fulfilled'

  return (
    <article className={done ? 'wish-ribbon is-done' : 'wish-ribbon'}>
      <p className="wish-meta">
        {wish.nickname} · {wish.category} · {STATUS_LABEL[wish.status]}
      </p>
      <p className="wish-text">{wish.text}</p>
      {wish.thankYou ? <p className="wish-thanks">还愿：{wish.thankYou}</p> : null}
      <p className="wish-meta">{formatRelative(new Date(wish.createdAt).getTime(), now)}</p>
      {wish.helps.length > 0 ? (
        <ul className="wish-helps">
          {wish.helps.map((help) => (
            <li key={help.id}>
              <strong>{help.nickname}</strong>
              <span> · {formatRelative(new Date(help.createdAt).getTime(), now)} · </span>
              {help.note}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="wish-actions">
        <button type="button" className="text-btn" aria-pressed={wish.plusedByMe} onClick={onPlus}>
          {wish.plusedByMe ? '已想要' : '也想要'} {wish.plusCount}
        </button>
        <button type="button" className="text-btn" onClick={() => (armed ? onReport() : onArm())}>
          {armed ? '确认举报' : '举报'}
        </button>
      </div>
      {!done && !wish.mine ? (
        <form
          className="wish-form"
          onSubmit={(event) => {
            event.preventDefault()
            if (!note.trim()) return
            onHelp(note.trim())
            setNote('')
          }}
        >
          <textarea
            value={note}
            maxLength={100}
            rows={2}
            placeholder={nickname ? `以「${nickname}」留下一句能怎么帮` : '先在上面写下绰号'}
            onChange={(event) => setNote(event.target.value)}
          />
          <button type="submit" className="btn" disabled={!nickname}>
            我来帮你
          </button>
        </form>
      ) : null}
      {!done && wish.mine ? (
        <form
          className="wish-form"
          onSubmit={(event) => {
            event.preventDefault()
            onFulfill(thankYou.trim())
          }}
        >
          <textarea
            value={thankYou}
            maxLength={80}
            rows={2}
            placeholder="还愿时，可以留一句谢谢"
            onChange={(event) => setThankYou(event.target.value)}
          />
          <button type="submit" className="btn btn-primary">
            已还愿
          </button>
        </form>
      ) : null}
    </article>
  )
}
