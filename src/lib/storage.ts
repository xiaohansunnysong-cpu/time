import { THEME_IDS, type CollectionEntry, type ThemeId } from '../types'

export const STORAGE_KEY = 'shijian-manghe-v1'
export const NOTE_LIMIT = 80

export type DailyCount = {
  date: string
  count: number
}

export type PersistedState = {
  drawn: Record<ThemeId, string[]>
  collection: CollectionEntry[]
  daily: DailyCount
  sound: boolean
  theme: ThemeId
}

export type StorageLike = {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
}

export function emptyDrawn(): Record<ThemeId, string[]> {
  return {
    qinzi: [],
    friends: [],
    family: [],
    party: [],
    solo: [],
  }
}

export function defaultState(today: string): PersistedState {
  return {
    drawn: emptyDrawn(),
    collection: [],
    daily: { date: today, count: 0 },
    sound: false,
    theme: 'qinzi',
  }
}

export function trimNote(note: string): string {
  const clean = note.replace(/\s+/g, ' ').trim()
  return [...clean].slice(0, NOTE_LIMIT).join('')
}

function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (THEME_IDS as readonly string[]).includes(value)
}

function isEntry(value: unknown): value is CollectionEntry {
  if (!value || typeof value !== 'object') return false
  const entry = value as Partial<CollectionEntry>
  return (
    typeof entry.entryId === 'string' &&
    typeof entry.activityId === 'string' &&
    isThemeId(entry.theme) &&
    typeof entry.tag === 'string' &&
    typeof entry.title === 'string' &&
    typeof entry.task === 'string' &&
    typeof entry.twist === 'string' &&
    typeof entry.note === 'string' &&
    typeof entry.acceptedAt === 'number'
  )
}

export function sanitizeState(raw: unknown, today: string): PersistedState {
  const base = defaultState(today)
  if (!raw || typeof raw !== 'object') return base

  const data = raw as Partial<PersistedState>
  const drawn = emptyDrawn()
  if (data.drawn && typeof data.drawn === 'object') {
    for (const theme of THEME_IDS) {
      const list = data.drawn[theme]
      if (!Array.isArray(list)) continue
      drawn[theme] = list.filter((id): id is string => typeof id === 'string' && id.length > 0)
    }
  }

  const daily =
    data.daily &&
    typeof data.daily === 'object' &&
    typeof data.daily.date === 'string' &&
    typeof data.daily.count === 'number' &&
    Number.isFinite(data.daily.count)
      ? { date: data.daily.date, count: Math.max(0, Math.floor(data.daily.count)) }
      : base.daily

  return {
    drawn,
    collection: Array.isArray(data.collection) ? data.collection.filter(isEntry) : [],
    daily,
    sound: data.sound === true,
    theme: isThemeId(data.theme) ? data.theme : 'qinzi',
  }
}

export function loadState(storage: StorageLike, today: string): PersistedState {
  try {
    const text = storage.getItem(STORAGE_KEY)
    if (!text) return defaultState(today)
    return sanitizeState(JSON.parse(text) as unknown, today)
  } catch {
    return defaultState(today)
  }
}

export function saveState(storage: StorageLike, state: PersistedState): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Quota or private mode: the session can continue without persisting.
  }
}

export function bumpDaily(daily: DailyCount, today: string): DailyCount {
  if (daily.date !== today) return { date: today, count: 1 }
  return { date: today, count: daily.count + 1 }
}

export function visibleDailyCount(daily: DailyCount, today: string): number {
  return daily.date === today ? daily.count : 0
}
